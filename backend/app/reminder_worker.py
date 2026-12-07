import logging
import os
import signal
import threading

from app.database.connection import SessionLocal
from app.core.vapid import get_vapid_diagnostics
from app.services.notification_service import process_due_reminders
from app.services.push_service import deliver_pending_pushes


logger = logging.getLogger("opstrack.reminder_worker")
stop_event = threading.Event()


def _request_shutdown(_signal_number, _frame) -> None:
    stop_event.set()


def run_worker() -> None:
    poll_seconds = max(1, int(os.getenv("REMINDER_POLL_SECONDS", "5")))
    diagnostics = get_vapid_diagnostics()
    if diagnostics:
        logger.warning("Browser push is unavailable: %s", " ".join(diagnostics))
    else:
        logger.info("Browser push VAPID configuration validated.")
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            try:
                process_due_reminders(db)
            except Exception:
                db.rollback()
                logger.exception("Scheduled reminder worker cycle failed.")
            try:
                deliver_pending_pushes(db)
            except Exception:
                db.rollback()
                logger.exception("Web Push worker cycle failed.")
        finally:
            db.close()
        stop_event.wait(poll_seconds)


def main() -> None:
    logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
    signal.signal(signal.SIGTERM, _request_shutdown)
    if hasattr(signal, "SIGINT"):
        signal.signal(signal.SIGINT, _request_shutdown)
    logger.info("Starting persistent reminder and Web Push worker.")
    run_worker()
    logger.info("Reminder and Web Push worker stopped.")


if __name__ == "__main__":
    main()
