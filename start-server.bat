@echo off
rem Starts the assistant's local server. The first time, it sets up Python's private package folder (server\.venv).
rem The file server\.venv\installed is written only after the install succeeded, so a failed or stopped install is redone on the next start.
cd /d "%~dp0"
if not exist server\.venv\installed (
  echo Setting up the server for the first time. This takes a few minutes...
  py -m venv server\.venv || goto :nopython
  server\.venv\Scripts\python -m pip install -r server\requirements.txt || goto :failed
  echo done> server\.venv\installed
)
echo Page and Mail Assistant server: http://127.0.0.1:8765  (keep this window open; close it to stop)
server\.venv\Scripts\python -m uvicorn server.main:app --host 127.0.0.1 --port 8765
pause
exit /b
:nopython
echo Python was not found. Install Python 3 from https://www.python.org and run this again.
pause
exit /b 1
:failed
echo Installing the packages failed. Check the internet connection and run this again.
pause
exit /b 1
