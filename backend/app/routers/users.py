from typing import Annotated, List, Optional
from fastapi import APIRouter, HTTPException, Path, Query
from pydantic import BaseModel, Field

# prefix="/users"：このルーター配下の全パスの先頭に /users が付与される（例：@router.get("/") は実URL /users/）
# tags=["users"]：OpenAPI/Swagger UI 上のグルーピングに使われる
router = APIRouter(prefix="/users", tags=["users"])

# === Pydantic v2 スタイルのモデル ===

# 共通フィールドnameを定義。Fieldで文字長を制約し、OpenAPIにも反映される
class UserBase(BaseModel):
    name: str = Field(min_length=1, max_length=50)

# 作成時の入力用。将来的にemailなどを追加してもUserへの影響を分離できる
class UserCreate(UserBase):
    pass

# 部分更新（PATCH）用。OptionalにしてNoneは「更新しない」を意味する
class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=50)

# レスポンスなどで返す確定形。idを含める
class User(UserBase):
    id: int

# お手軽なインメモリ DB（実務では RDB 等に置き換え）
_FAKE_DB: list[User] = [
    User(id=1, name="Alice"),
    User(id=2, name="Bob"),
]

# データベースにある大量のユーザを、検索でき(q)・必要な件数だけ(limit)・必要な位置から(offset)取り出せるようにできるAPI
# response_model=List[User]：出力のスキーマを固定し、不要なフィールドを除去してOpenAPIにも反映する
@router.get("/", response_model=List[User])
def list_users(
    # 以下、クエリ引数
    q: Annotated[Optional[str], Query(description="部分一致で絞り込み")] = None, # 検索キーワードで部分一致検索
    limit: Annotated[int, Query(ge=1, le=100)] = 50, # 表示レコード数を1-100に制約
    offset: Annotated[int, Query(ge=0)] = 0, # 0以上に制約
):
    """ユーザ一覧を取得する"""
    data = _FAKE_DB
    # 検索キーワードは、空欄でなければ絞り込みされる。なければあるデータ全て表示される
    if q:
        # 検索キーワードに全て小文字にする、かつ、FAKE_DBのname列も全て小文字にして部分一致検索をする
        data = [u for u in data if q.lower() in u.name.lower()]
    return data[offset : offset + limit] # 表示範囲ぶんだけ返す

# ユーザIDがXXのユーザ名を取り出す
# 1つのユーザIDに複数人いれば、複数人が表示される
@router.get("/{user_id}", response_model=User)
def get_user(
    user_id: Annotated[int, Path(ge=1, description="ユーザーID")]
    # Path(ge=1)：パスパラメータuser_idは1以上であることを保証する
):
    user = next((u for u in _FAKE_DB if u.id == user_id), None)
    if not user:
        # HTTPExceptionはFastAPIがJSON化して返す
        raise HTTPException(status_code=404, detail="User not found")
    return user

# 新しいユーザを_FAKE_DBに追加する
# 入力は UserCreate。フィールド検証は自動
# status_code=201：作成成功の慣習に従う。余裕があればLocationヘッダを返す設計も望ましい
@router.post("/", response_model=User, status_code=201)
def create_user(payload: UserCreate):
    # new_id：現在の最大ID+1という単純払い出し。実務ではDBのAutoIncrementやUUIDを使うべき
    new_id = max((u.id for u in _FAKE_DB), default=0) + 1
    user = User(id=new_id, **payload.model_dump())
    _FAKE_DB.append(user)
    return user

# ユーザの情報を更新する
@router.patch("/{user_id}", response_model=User)
def update_user(user_id: int, payload: UserUpdate):
    for i, u in enumerate(_FAKE_DB):
        if u.id == user_id:
            data = u.model_dump()
            patch = {k: v for k, v in payload.model_dump().items() if v is not None}
            data.update(patch)
            _FAKE_DB[i] = User(**data)
            return _FAKE_DB[i]
    raise HTTPException(status_code=404, detail="User not found")

# ユーザの削除をする
# 成功時は本文なしの 204 を返す。RESTの慣習に従う
# 変化がなければ（＝該当IDが無ければ）404を返す
@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int):
    global _FAKE_DB # 再束縛しているものの、スレッドセーフではない
    before = len(_FAKE_DB)
    _FAKE_DB = [u for u in _FAKE_DB if u.id != user_id]
    if len(_FAKE_DB) == before:
        raise HTTPException(status_code=404, detail="User not found")
    return