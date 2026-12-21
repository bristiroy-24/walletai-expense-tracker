"""Dev server runner that also works on Windows.

psycopg's async mode cannot use Windows' default ProactorEventLoop, so plain
`uvicorn app.main:app` fails on the first database query there. This runs
uvicorn on a SelectorEventLoop instead (same behaviour on other platforms).

    python run_dev.py [--port 8000] [--reload]
"""
import argparse
import asyncio
import selectors
import sys

import uvicorn


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()

    server = uvicorn.Server(uvicorn.Config("app.main:app", host=args.host, port=args.port))
    if sys.platform == "win32":
        asyncio.run(server.serve(), loop_factory=lambda: asyncio.SelectorEventLoop(selectors.SelectSelector()))
    else:
        asyncio.run(server.serve())


if __name__ == "__main__":
    main()
