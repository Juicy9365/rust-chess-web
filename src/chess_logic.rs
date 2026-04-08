use chess::{
    Board, BoardStatus, ChessMove, Color, File, MoveGen, Piece, Rank, Square, ALL_SQUARES,
};

use crate::models::{GameStateResponse, PieceOnBoard};

pub fn build_state_response(board: &Board) -> GameStateResponse {
    let mut pieces = Vec::new();

    for square in ALL_SQUARES {
        if let (Some(piece), Some(color)) = (board.piece_on(square), board.color_on(square)) {
            pieces.push(PieceOnBoard {
                square: square_name(square),
                piece: piece_name(piece).to_string(),
                color: color_name(color).to_string(),
            });
        }
    }

    GameStateResponse {
        pieces,
        turn: color_name(board.side_to_move()).to_string(),
        status: status_name(board.status()).to_string(),
        check: board.checkers().popcnt() > 0,
    }
}

pub fn legal_target_squares(board: &Board, from: Square) -> Vec<String> {
    MoveGen::new_legal(board)
        .filter(|mv| mv.get_source() == from)
        .map(|mv| square_name(mv.get_dest()))
        .collect()
}

pub fn choose_move(
    board: &Board,
    from: Square,
    to: Square,
    promotion: Option<Piece>,
) -> Option<ChessMove> {
    let matching_moves: Vec<ChessMove> = MoveGen::new_legal(board)
        .filter(|mv| mv.get_source() == from && mv.get_dest() == to)
        .collect();

    if matching_moves.is_empty() {
        return None;
    }

    if let Some(piece) = promotion {
        return matching_moves
            .into_iter()
            .find(|mv| mv.get_promotion() == Some(piece));
    }

    if matching_moves.len() == 1 {
        return matching_moves.first().copied();
    }

    matching_moves
        .into_iter()
        .find(|mv| mv.get_promotion() == Some(Piece::Queen))
}

pub fn parse_square(value: &str) -> Option<Square> {
    if value.len() != 2 {
        return None;
    }

    let mut chars = value.chars();
    let file_char = chars.next()?.to_ascii_lowercase();
    let rank_char = chars.next()?;

    let file_idx = match file_char {
        'a'..='h' => (file_char as u8 - b'a') as usize,
        _ => return None,
    };

    let rank_idx = match rank_char {
        '1'..='8' => (rank_char as u8 - b'1') as usize,
        _ => return None,
    };

    Some(Square::make_square(
        Rank::from_index(rank_idx),
        File::from_index(file_idx),
    ))
}

pub fn parse_promotion(value: Option<&str>) -> Option<Option<Piece>> {
    match value {
        None => Some(None),
        Some(raw) if raw.is_empty() => Some(None),
        Some(raw) => {
            let mut chars = raw.chars();
            let c = chars.next()?.to_ascii_lowercase();
            if chars.next().is_some() {
                return None;
            }

            let piece = match c {
                'q' => Piece::Queen,
                'r' => Piece::Rook,
                'b' => Piece::Bishop,
                'n' => Piece::Knight,
                _ => return None,
            };
            Some(Some(piece))
        }
    }
}

pub fn status_ongoing(board: &Board) -> bool {
    board.status() == BoardStatus::Ongoing
}

fn piece_name(piece: Piece) -> &'static str {
    match piece {
        Piece::Pawn => "pawn",
        Piece::Knight => "knight",
        Piece::Bishop => "bishop",
        Piece::Rook => "rook",
        Piece::Queen => "queen",
        Piece::King => "king",
    }
}

fn color_name(color: Color) -> &'static str {
    match color {
        Color::White => "white",
        Color::Black => "black",
    }
}

fn status_name(status: BoardStatus) -> &'static str {
    match status {
        BoardStatus::Ongoing => "ongoing",
        BoardStatus::Stalemate => "stalemate",
        BoardStatus::Checkmate => "checkmate",
    }
}

fn square_name(square: Square) -> String {
    const FILES: [char; 8] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const RANKS: [char; 8] = ['1', '2', '3', '4', '5', '6', '7', '8'];
    let file = FILES[square.get_file().to_index()];
    let rank = RANKS[square.get_rank().to_index()];
    format!("{file}{rank}")
}
