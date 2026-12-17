"""Create an admin or reset an admin's password.

    docker compose exec backend python -m app.admin_cli chef@example.com
    (prompts for the password; or pass --password-stdin and pipe it in)
"""

import argparse
import asyncio
import getpass
import sys

from sqlalchemy import func, select

from .db import SessionLocal
from .models import AdminUser
from .security import hash_password


async def main() -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("email")
    p.add_argument("--password-stdin", action="store_true", help="read the password from stdin")
    p.add_argument("--deactivate", action="store_true", help="disable this admin instead")
    a = p.parse_args()
    email = a.email.strip().lower()

    async with SessionLocal() as s:
        user = (await s.execute(select(AdminUser).where(func.lower(AdminUser.email) == email))).scalar_one_or_none()
        if a.deactivate:
            if not user:
                print(f"no admin {email}", file=sys.stderr)
                return 1
            user.is_active = False
            await s.commit()
            print(f"deactivated {email}")
            return 0

        pw = sys.stdin.readline().rstrip("\n") if a.password_stdin else getpass.getpass("Password: ")
        if len(pw) < 10:
            print("password must be at least 10 characters", file=sys.stderr)
            return 1
        if user:
            user.password_hash, user.is_active = hash_password(pw), True
            action = "updated password for"
        else:
            s.add(AdminUser(email=email, password_hash=hash_password(pw)))
            action = "created admin"
        await s.commit()
        print(f"{action} {email}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
