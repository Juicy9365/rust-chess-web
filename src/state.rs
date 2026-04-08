use chess::Board;
use std::sync::Arc;
use tokio::sync::Mutex;

#[derive(Clone)]
pub struct AppState {
    pub board: Arc<Mutex<Board>>,
}

impl AppState {
    pub fn new() -> Self {
        Self {
            board: Arc::new(Mutex::new(Board::default())),
        }
    }
}
