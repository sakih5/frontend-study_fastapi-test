from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

router = APIRouter(prefix="/items", tags=["items"])

# 共通フィールドを定義する基底スキーマ
# name は1〜100文字、price は0以上というバリデーションが宣言的に付与され、OpenAPIにも反映される
class ItemBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: float = Field(ge=0)

# ItemCreate は作成要求の入力用スキーマである。将来 description 等を追加しても出力側とは独立に進化できる
class ItemCreate(ItemBase):
    pass

# Item は応答用の完全形スキーマである。id を含めることで、作成後の応答や一覧の要素として使える
class Item(ItemBase):
    id: int

# 単純なリストでデータを保持している学習用実装である。プロセス再起動で消える、並行アクセスに弱い（スレッドセーフでない）などの制約があるため、実務ではRDBやKVストアを使うべきである
_FAKE_ITEMS: list[Item] = [
    Item(id=1, name="Pen", price=120),
    Item(id=2, name="Notebook", price=380),
]

# 商品の一覧取得
# response_model=List[Item] により、返却JSONの形を固定し、不要なフィールドがあれば自動で除去される。OpenAPIにも反映される
# 価格の上限と下限をクエリパラメータとして設定し、絞り込むことができる
@router.get("/", response_model=List[Item])
def list_items(
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
):
    items = _FAKE_ITEMS
    if min_price is not None:
        items = [i for i in items if i.price >= min_price]
    if max_price is not None:
        items = [i for i in items if i.price <= max_price]
    return items

# 商品IDに対応する商品名を取り出す
@router.get("/{item_id}", response_model=Item)
def get_item(item_id: int):
    item = next((i for i in _FAKE_ITEMS if i.id == item_id), None)
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    return item

# 商品を追加する
@router.post("/", response_model=Item, status_code=201)
def create_item(payload: ItemCreate):
    new_id = max((i.id for i in _FAKE_ITEMS), default=0) + 1
    item = Item(id=new_id, **payload.model_dump())
    _FAKE_ITEMS.append(item)
    return item