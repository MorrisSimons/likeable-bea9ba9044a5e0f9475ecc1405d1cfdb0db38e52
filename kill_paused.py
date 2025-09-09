from e2b_code_interpreter import Sandbox
import asyncio

async def kill_paused_sandboxes():
    """
    Kill all paused E2B sandboxes.
    Handles pagination by running multiple times until no more paused sandboxes are found.
    """
    import subprocess
    import re
    
    try:
        print("Searching for paused sandboxes...")
        
        total_killed = 0
        batch_count = 0
        
        while True:
            batch_count += 1
            print(f"Checking batch {batch_count}...")
            
            # List paused sandboxes using CLI
            result = subprocess.run(
                ["e2b", "sbx", "ls", "-s", "paused"],
                capture_output=True,
                text=True
            )
            
            if result.returncode != 0:
                print(f"Failed to list sandboxes: {result.stderr}")
                break
            
            output = result.stdout.strip()
            
            if not output or "No sandboxes found" in output:
                print("No more sandboxes found.")
                break
            
            # Parse the output to extract sandbox IDs
            # Remove ANSI escape codes first
            ansi_escape = re.compile(r'\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])')
            clean_output = ansi_escape.sub('', output)
            
            # Extract sandbox IDs from the first column of each data line
            lines = clean_output.split('\n')
            sandbox_ids = []
            
            for line in lines:
                # Look for lines that contain a 20-character ID (any state)
                if line.strip() and len(line.split()) > 1:
                    # Extract the first 20-character alphanumeric string from the line (the sandbox ID)
                    match = re.search(r'^\s+([a-z0-9]{20})', line)
                    if match:
                        sandbox_id = match.group(1)
                        # Skip template IDs
                        if sandbox_id not in ['nlhz8vlwyupq845jsdg9', 'lwm0csai453c9egr2l9s']:
                            sandbox_ids.append(sandbox_id)
            
            # Remove duplicates while preserving order
            sandbox_ids = list(dict.fromkeys(sandbox_ids))
            
            if not sandbox_ids:
                print("No sandboxes found in this batch.")
                break
            
            print(f"Found {len(sandbox_ids)} sandbox(es) in batch {batch_count}. Killing them...")
            
            batch_killed = 0
            for sandbox_id in sandbox_ids:
                print(f"Killing sandbox: {sandbox_id}")
                kill_result = subprocess.run(
                    ["e2b", "sbx", "kill", sandbox_id],
                    capture_output=True,
                    text=True
                )
                if kill_result.returncode == 0:
                    print(f"✓ Successfully killed sandbox: {sandbox_id}")
                    batch_killed += 1
                else:
                    print(f"✗ Failed to kill sandbox {sandbox_id}: {kill_result.stderr}")
            
            total_killed += batch_killed
            print(f"Killed {batch_killed} sandboxes in batch {batch_count}. Total killed: {total_killed}")
            
            # If we found no sandboxes in this batch, we're done
            if len(sandbox_ids) == 0:
                print("No sandboxes found in this batch - we're done!")
                break
            
            # If we killed 0 sandboxes in this batch, we're done (they were already killed)
            if batch_killed == 0:
                print("No new sandboxes to kill - we're done!")
                break
        
        print(f"Completed! Total killed: {total_killed} sandboxes across {batch_count} batches.")
            
    except FileNotFoundError:
        print("E2B CLI not found. Please install it with: pip install e2b")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    asyncio.run(kill_paused_sandboxes())
