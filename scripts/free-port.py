"""Print a free TCP port that will still be free in a few minutes.

Asking the OS for port 0 returns one from the ephemeral range (49152+ on macOS),
which it also hands to every outgoing connection. The iOS smoke scripts choose
their ports a minute or more before using them, so another process could take one
meanwhile. These come from below that range, and below Docker's own (32768+).
"""

import random
import socket

for port in random.sample(range(20000, 32000), 200):
    with socket.socket() as s:
        try:
            s.bind(("0.0.0.0", port))
        except OSError:
            continue
    print(port)
    break
else:
    raise SystemExit("free-port: nothing free between 20000 and 32000")
