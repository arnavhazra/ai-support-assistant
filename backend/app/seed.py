from pathlib import Path

from sqlalchemy.orm import Session

from app.db import Base, SessionLocal, engine
from app.models import Company, Guideline, User
from app.security import hash_password
from app.services.guidelines import create_guideline_version

DEMO_USER_EMAIL = "agent@screening.test"
DEMO_USER_PASSWORD = "ScreeningPass2026!"

COMPANIES_DATA = [
    {
        "name": "Bookshop",
        "description": "Online bookstore customer support dealing with shipping, damaged items, and returns.",
        "guideline_file": "bookshop_support_guidelines.txt",
    },
    {
        "name": "VPN SaaS",
        "description": "Virtual Private Network SaaS support covering connection failures, billing, and protocol setup.",
        "guideline_file": "vpn_support_guidelines.txt",
    },
]


def find_guideline_path(filename: str) -> Path | None:
    """Search for the guideline file across common root and project directories."""
    candidates = [
        Path.cwd() / filename,
        Path.cwd().parent / filename,
        Path(__file__).resolve().parent.parent.parent / filename,
        Path(__file__).resolve().parent.parent / filename,
    ]
    for candidate in candidates:
        if candidate.is_file():
            return candidate
    return None


def seed_database(db: Session | None = None) -> None:
    """Idempotently seed the demo user, companies, and base support guidelines."""
    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    close_on_exit = False
    if db is None:
        db = SessionLocal()
        close_on_exit = True

    try:
        # 1. Seed Demo User
        demo_user = db.query(User).filter(User.email == DEMO_USER_EMAIL).first()
        if not demo_user:
            demo_user = User(
                email=DEMO_USER_EMAIL,
                password_hash=hash_password(DEMO_USER_PASSWORD),
            )
            db.add(demo_user)
            db.commit()
            db.refresh(demo_user)
            print(f"[Seed] Created demo user: {DEMO_USER_EMAIL}")
        else:
            print(f"[Seed] Demo user already exists: {DEMO_USER_EMAIL}")

        # 2. Seed Companies & Guidelines
        for comp_data in COMPANIES_DATA:
            company = (
                db.query(Company)
                .filter(Company.name == comp_data["name"])
                .first()
            )
            if not company:
                company = Company(
                    name=comp_data["name"],
                    description=comp_data["description"],
                )
                db.add(company)
                db.commit()
                db.refresh(company)
                print(f"[Seed] Created company: {company.name} (ID: {company.id})")
            else:
                print(f"[Seed] Company already exists: {company.name} (ID: {company.id})")

            # Check if company has any guideline
            existing_guideline = (
                db.query(Guideline)
                .filter(Guideline.company_id == company.id)
                .first()
            )
            if not existing_guideline:
                guideline_file = comp_data["guideline_file"]
                path = find_guideline_path(guideline_file)
                if path and path.is_file():
                    content_bytes = path.read_bytes()
                    guideline = create_guideline_version(
                        db=db,
                        company_id=company.id,
                        filename=guideline_file,
                        file_bytes=content_bytes,
                        content_type="text/plain",
                        uploaded_by=demo_user.id,
                    )
                    print(
                        f"[Seed] Uploaded guideline for {company.name}: "
                        f"{guideline.filename} v{guideline.version} ({guideline.char_count} chars)"
                    )
                else:
                    print(f"[Seed] Warning: Guideline file not found: {guideline_file}")
            else:
                print(
                    f"[Seed] Company {company.name} already has guideline v{existing_guideline.version}"
                )

        print("[Seed] Seeding completed successfully.")

    finally:
        if close_on_exit:
            db.close()


if __name__ == "__main__":
    seed_database()
