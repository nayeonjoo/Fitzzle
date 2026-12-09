import { execFileSync } from 'node:child_process';

// Windows user environment is persistent across restarts, but an existing
// server process does not automatically inherit changes made in another shell.
// Read it privately and lazily without logging the key or sending it to Vite.
export function initializeGeminiKey() {
  if (process.env.GEMINI_API_KEY || process.platform !== 'win32') return;
  try {
    const key = execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command','[Environment]::GetEnvironmentVariable("GEMINI_API_KEY", "User")'], {encoding:'utf8',stdio:['ignore','pipe','ignore'],windowsHide:true,timeout:5000}).trim();
    if (key) process.env.GEMINI_API_KEY = key;
  } catch { /* The API routes report a missing key without disclosing details. */ }
}
