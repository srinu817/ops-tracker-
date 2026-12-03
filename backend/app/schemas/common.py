from typing import Literal


Department = Literal["DevOps", "Operations", "PMO", "Development"]
RecordSubType = Literal[
    "Internal",
    "MoC Review",
    "RCS Review",
    "CSDD HO Meeting",
    "CSDD Meeting",
    "State Meeting",
]
RecordStatus = Literal["Open", "In Progress", "Scheduled", "Closed", "Cancelled"]

DEPARTMENTS = ("DevOps", "Operations", "PMO", "Development")
RECORD_SUBTYPES = frozenset(
    {
        "Internal",
        "MoC Review",
        "RCS Review",
        "CSDD HO Meeting",
        "CSDD Meeting",
        "State Meeting",
    }
)
RECORD_STATUSES = frozenset(
    {"Open", "In Progress", "Scheduled", "Closed", "Cancelled"}
)
