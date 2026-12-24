"""Подключает почту сайта: спрашивает ящик и пароль, проверяет их письмом и сохраняет.

На сервере:  sudo python3 /opt/arzonol/current/backend/mail_setup.py
У себя:      python3 backend/mail_setup.py   (настройки попадут в .env)

Пароль на экране не виден и никуда, кроме файла настроек, не записывается.
"""
import getpass
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

# Папку версии чистит пользователь без прав root: чужой __pycache__ помешал бы обновлению
sys.dont_write_bytecode = True
ON_SERVER = os.geteuid() == 0
TARGET = Path("/etc/arzonol.env") if ON_SERVER else Path(__file__).resolve().parents[1] / ".env"
SERVICE = "arzonol-api.service"


def quoted(value: str) -> str:
    """Значение для EnvironmentFile: в двойных кавычках systemd понимает \\ перед " \\ ` $"""
    return value if re.fullmatch(r"[\w@.+:/-]+", value, re.A) else '"' + re.sub(r'(["\\`$])', r"\\\1", value) + '"'


def save(path: Path, values: dict[str, str]) -> None:
    """Меняет только свои строки; файл читает лишь владелец."""
    old = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    kept = [line for line in old if line.split("=", 1)[0].strip() not in values]
    text = "\n".join([*kept, *(f"{key}={quoted(value)}" for key, value in values.items())]) + "\n"
    fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=".arzonol-")  # создаётся с правами 600
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(text)
        os.replace(temporary, path)
    except BaseException:
        os.unlink(temporary)
        raise


def restart() -> bool:
    subprocess.run(["systemctl", "restart", SERVICE], check=True)
    for _ in range(20):
        time.sleep(1)
        try:
            with urllib.request.urlopen("http://127.0.0.1:8000/api/health", timeout=3):
                return True
        except OSError:
            pass
    return False


def main() -> int:
    print("Почта, с которой сайт будет слать коды. Для Gmail нужен пароль приложения:")
    print("https://myaccount.google.com/apppasswords\n")
    user = input("Адрес почты: ").strip()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", user):
        print("Это не похоже на адрес почты.")
        return 1
    gmail = user.lower().endswith("@gmail.com")
    host = "smtp.gmail.com" if gmail else input("Сервер исходящей почты (SMTP): ").strip()
    password = getpass.getpass("Пароль (при вводе не виден): ").strip()
    if gmail:
        password = re.sub(r"\s", "", password)  # Google показывает его с пробелами
    values = {"ARZONOL_SMTP_HOST": host, "ARZONOL_SMTP_PORT": "587", "ARZONOL_SMTP_USER": user, "ARZONOL_SMTP_PASSWORD": password}

    os.environ.update(values, ARZONOL_LOAD_ENV="0", ARZONOL_SMTP_FROM="")
    import mailer
    print("Проверяю: отправляю письмо на этот же адрес…")
    try:
        mailer.send(user, "ArzonOL: почта подключена", "Это проверочное письмо. Сайт может отправлять коды для регистрации и нового пароля.")
    except OSError as exc:
        print("Почта не приняла пароль. Ничего не изменено." if type(exc).__name__ == "SMTPAuthenticationError"
              else f"Письмо не отправилось ({type(exc).__name__}). Ничего не изменено.")
        return 1
    save(TARGET, {**values, "ARZONOL_SMTP_FROM": user})
    print(f"Письмо ушло, настройки сохранены в {TARGET}")
    if ON_SERVER:
        if not restart():
            print(f"Сайт не ответил после перезапуска: systemctl status {SERVICE}")
            return 1
        print("Готово: регистрация теперь с кодом из письма, в окне входа есть «Забыли пароль?».")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (KeyboardInterrupt, EOFError):
        print("\nОтменено, ничего не изменено.")
        sys.exit(1)
