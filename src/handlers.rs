use axum::extract::{Query, State};
use axum::response::Html;
use axum::Json;
use chess::Board;

use crate::chess_logic::{
    build_state_response, choose_move, legal_target_squares, parse_promotion, parse_square,
    status_ongoing,
};
use crate::error::{ApiResult, bad_request};
use crate::models::{GameStateResponse, LegalMovesQuery, LegalMovesResponse, MoveRequest};
use crate::state::AppState;

pub async fn index() -> Html<&'static str> {
    Html(include_str!("../static/index.html"))
}

pub async fn get_state(State(state): State<AppState>) -> ApiResult<GameStateResponse> {
    let board = state.board.lock().await;
    Ok(Json(build_state_response(&board)))
}

pub async fn get_legal_moves(
    State(state): State<AppState>,
    Query(query): Query<LegalMovesQuery>,
) -> ApiResult<LegalMovesResponse> {
    let from = parse_square(&query.from).ok_or_else(|| bad_request("Invalid 'from' square"))?;
    let board = state.board.lock().await;
    let targets = legal_target_squares(&board, from);

    Ok(Json(LegalMovesResponse {
        from: query.from,
        targets,
    }))
}

pub async fn play_move(
    State(state): State<AppState>,
    Json(payload): Json<MoveRequest>,
) -> ApiResult<GameStateResponse> {
    let from = parse_square(&payload.from).ok_or_else(|| bad_request("Invalid 'from' square"))?;
    let to = parse_square(&payload.to).ok_or_else(|| bad_request("Invalid 'to' square"))?;
    let promotion = parse_promotion(payload.promotion.as_deref())
        .ok_or_else(|| bad_request("Promotion must be one of q, r, b, n"))?;

    let mut board = state.board.lock().await;

    if !status_ongoing(&board) {
        return Err(bad_request("Game is over. Reset to play again."));
    }

    let chosen_move = choose_move(&board, from, to, promotion).ok_or_else(|| {
        if promotion.is_some() {
            bad_request("Illegal promotion piece for this move")
        } else {
            bad_request("Illegal move")
        }
    })?;

    *board = board.make_move_new(chosen_move);
    Ok(Json(build_state_response(&board)))
}

pub async fn reset_game(State(state): State<AppState>) -> ApiResult<GameStateResponse> {
    let mut board = state.board.lock().await;
    *board = Board::default();
    Ok(Json(build_state_response(&board)))
}
