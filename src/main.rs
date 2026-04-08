mod chess_logic;
mod error;
mod handlers;
mod models;
mod state;

use axum::Router;
use axum::routing::{get, post};
use handlers::{get_legal_moves, get_state, index, play_move, reset_game};
use state::AppState;
use std::net::SocketAddr;
use tower_http::services::ServeDir;

#[tokio::main]
async fn main() {
    let state = AppState::new();

    let app = Router::new()
        .route("/", get(index))
        .route("/api/state", get(get_state))
        .route("/api/move", post(play_move))
        .route("/api/reset", post(reset_game))
        .route("/api/legal-moves", get(get_legal_moves))
        .nest_service("/static", ServeDir::new("static"))
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], 3000));
    println!("Chess app running at http://{addr}");

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind address");
    axum::serve(listener, app)
        .await
        .expect("server exited with error");
}
