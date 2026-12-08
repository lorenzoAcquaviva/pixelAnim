FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py VERSION ./
COPY static ./static

EXPOSE 9900
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "9900"]