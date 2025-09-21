from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware # CORSを処理するためのミドルウェア
from app.routers import users, items

app = FastAPI(
    # 以下OpenAPIスキーマとSwagger UI(/docs)に反映されるメタ情報
    title="Backend Study FastAPI",
    version="1.0.0",
    description="Sample FastAPI backend with versioned routes",
)

# CORS（開発中はワイルドカードで簡便に。実運用は限定推奨）
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # 許可するオリジンのリスト。"*"は全許可の意。開発中は"*"で良いが、運用時は具体的なオリジン名を記載する必要がある
    allow_credentials=True, # Cookieや認証ヘッダの送受信を許可するかどうか
    allow_methods=["*"], # 許可する HTTP メソッド
    allow_headers=["*"], # 許可するカスタムヘッダ
)

# ルーターを /v1 配下にマウント（= URLパス方式でバージョニング）
app.include_router(users.router, prefix="/v1")
app.include_router(items.router, prefix="/v1")

# ヘルスチェック(サーバーが起動してリクエストを受け付けられる状態か確認するに、Zabbixなどの監視ツールが定期的にたたく用のAPI)
@app.get("/health", tags=["health"])
def health():
    return {"status": "ok"}