use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
pub struct MoveRequest {
    pub from: String,
    pub to: String,
    pub promotion: Option<String>,
}

#[derive(Deserialize)]
pub struct LegalMovesQuery {
    pub from: String,
}

#[derive(Serialize)]
pub struct ErrorResponse {
    pub error: String,
}

#[derive(Serialize)]
pub struct PieceOnBoard {
    pub square: String,
    pub piece: String,
    pub color: String,
}

#[derive(Serialize)]
pub struct GameStateResponse {
    pub pieces: Vec<PieceOnBoard>,
    pub turn: String,
    pub status: String,
    pub check: bool,
}

#[derive(Serialize)]
pub struct LegalMovesResponse {
    pub from: String,
    pub targets: Vec<String>,
}
