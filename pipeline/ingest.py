"""Save the raw trial data to data/raw/gbsg2.csv, untouched.

The file is committed to the repo, so you only need this if you delete it.
"""
from pathlib import Path

RAW = Path(__file__).parent.parent / "data" / "raw" / "gbsg2.csv"


def ingest():
    if RAW.exists():
        return RAW
    from lifelines.datasets import load_gbsg2

    RAW.parent.mkdir(parents=True, exist_ok=True)
    load_gbsg2().to_csv(RAW, index=False)
    return RAW
