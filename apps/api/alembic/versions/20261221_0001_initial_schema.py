"""Initial TBCough AI schema (6 tables + enums + indexes)

Revision ID: 20261221_0001
Revises:
Create Date: 2026-12-21 21:55:00
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20261221_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    user_role_enum = sa.Enum(
        "USER", "NAKES", "ADMIN", "DATA_SCIENTIST", name="user_role"
    )
    gender_type_enum = sa.Enum("LAKI_LAKI", "PEREMPUAN", name="gender_type")
    risk_category_enum = sa.Enum("RENDAH", "SEDANG", "TINGGI", name="risk_category")

    op.create_table(
        "users",
        sa.Column("id_user", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nama", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=150), nullable=False),
        sa.Column("password", sa.String(length=255), nullable=False),
        sa.Column("usia", sa.SmallInteger(), nullable=False),
        sa.Column("jenis_kelamin", gender_type_enum, nullable=False),
        sa.Column(
            "role",
            user_role_enum,
            nullable=False,
            server_default="USER",
        ),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("usia >= 0 AND usia <= 120", name="ck_users_usia_range"),
        sa.PrimaryKeyConstraint("id_user"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("idx_users_email", "users", ["email"], unique=False)

    op.create_table(
        "ai_models",
        sa.Column("id_model", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("nama_model", sa.String(length=100), nullable=False),
        sa.Column("versi", sa.String(length=30), nullable=False),
        sa.Column("akurasi", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("model_file_path", sa.String(length=500), nullable=False),
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("uploaded_by", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint(
            "akurasi >= 0 AND akurasi <= 100",
            name="ck_ai_models_akurasi_range",
        ),
        sa.ForeignKeyConstraint(
            ["uploaded_by"], ["users.id_user"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id_model"),
        sa.UniqueConstraint("versi"),
    )

    op.create_table(
        "screenings",
        sa.Column("id_screening", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_user", sa.Integer(), nullable=False),
        sa.Column(
            "tanggal",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "audio_probability", sa.Numeric(precision=5, scale=4), nullable=False
        ),
        sa.Column("symptom_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column(
            "risk_factor_score", sa.Numeric(precision=5, scale=2), nullable=False
        ),
        sa.Column("final_risk_score", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("kategori_risiko", risk_category_enum, nullable=False),
        sa.Column("catatan_medis", sa.Text(), nullable=True),
        sa.CheckConstraint(
            "final_risk_score >= 0 AND final_risk_score <= 100",
            name="ck_screenings_final_risk_score_range",
        ),
        sa.ForeignKeyConstraint(["id_user"], ["users.id_user"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id_screening"),
    )
    op.create_index(
        "idx_screenings_user_tanggal",
        "screenings",
        ["id_user", sa.text("tanggal DESC")],
        unique=False,
    )
    op.create_index(
        "idx_screenings_kategori", "screenings", ["kategori_risiko"], unique=False
    )

    op.create_table(
        "symptoms",
        sa.Column("id_symptom", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_screening", sa.Integer(), nullable=False),
        sa.Column(
            "batuk_dahak",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "demam", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "keringat_malam",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "bb_turun", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.ForeignKeyConstraint(
            ["id_screening"], ["screenings.id_screening"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id_symptom"),
        sa.UniqueConstraint("id_screening"),
    )

    op.create_table(
        "risk_factors",
        sa.Column("id_risk", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_screening", sa.Integer(), nullable=False),
        sa.Column(
            "kontak_tbc",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "merokok", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column(
            "riwayat_tbc",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column("faktor_lingkungan", sa.String(length=255), nullable=True),
        sa.ForeignKeyConstraint(
            ["id_screening"], ["screenings.id_screening"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id_risk"),
        sa.UniqueConstraint("id_screening"),
    )

    op.create_table(
        "cough_audios",
        sa.Column("id_audio", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("id_screening", sa.Integer(), nullable=False),
        sa.Column("id_model", sa.Integer(), nullable=True),
        sa.Column("file_path", sa.String(length=500), nullable=False),
        sa.Column("durasi", sa.Numeric(precision=4, scale=2), nullable=False),
        sa.Column("format_audio", sa.String(length=20), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.ForeignKeyConstraint(
            ["id_model"], ["ai_models.id_model"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["id_screening"], ["screenings.id_screening"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id_audio"),
        sa.UniqueConstraint("id_screening"),
    )


def downgrade() -> None:
    op.drop_table("cough_audios")
    op.drop_table("risk_factors")
    op.drop_table("symptoms")
    op.drop_index("idx_screenings_kategori", table_name="screenings")
    op.drop_index("idx_screenings_user_tanggal", table_name="screenings")
    op.drop_table("screenings")
    op.drop_table("ai_models")
    op.drop_index("idx_users_email", table_name="users")
    op.drop_table("users")

    bind = op.get_bind()
    sa.Enum(name="risk_category").drop(bind, checkfirst=True)
    sa.Enum(name="gender_type").drop(bind, checkfirst=True)
    sa.Enum(name="user_role").drop(bind, checkfirst=True)
