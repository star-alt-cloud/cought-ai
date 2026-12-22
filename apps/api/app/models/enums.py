import enum


class UserRole(str, enum.Enum):
    USER = "USER"
    NAKES = "NAKES"
    ADMIN = "ADMIN"
    DATA_SCIENTIST = "DATA_SCIENTIST"


class GenderType(str, enum.Enum):
    LAKI_LAKI = "LAKI_LAKI"
    PEREMPUAN = "PEREMPUAN"


class RiskCategory(str, enum.Enum):
    RENDAH = "RENDAH"
    SEDANG = "SEDANG"
    TINGGI = "TINGGI"
