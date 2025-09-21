// 接続先（= バックエンドのベースURL。WSLやDockerの設定に合わせて変更）
const API_BASE = "http://localhost:8000"; // 例: FastAPIのUvicornが:8000で待受
// ← ここを "/api" にするとDockerのnginx経由に

// クエリ文字列を安全に組み立てる小道具
// qs({q: "ali", limit: 50}) → "q=ali&limit=50"
// アロー関数式で定義されている。=> の手前にある () に書かれたものが引数、 => の先にあるものが返り値
const qs = (obj) =>
  Object.entries(obj) // オブジェクト
    .filter(([, v]) => v !== undefined && v !== null && v !== "") // undefined、null、空文字は落としてからkey=value&...を作成
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join("&");

// async: この関数は「非同期処理（Promiseを返す関数）」ですと宣言するキーワード
// await: Promise の「結果が返るまで待つ」構文
//
// ポイント:
// 1. async function の中だけで await が使える
// 2. await を書いた行は、Promise が解決されるまで処理が一時停止する
// 3. その結果、次の行の処理は「結果を受け取ってから」実行される
// 4. これにより .then(...) をチェーンで書かずに、同期処理っぽく書ける
async function loadUsers() {
  // document: ブラウザが表示しているページ全体（HTML文書）を表すオブジェクト
  // getElementById: 「このHTMLの中から、指定した id を持つ要素を1つ取り出す」メソッド
  // - HTMLのルール上、id属性は一意であるべきで、同じidを2つ以上つけないでねという前提があるが、
  // - もし誤って同じidを2つ以上つけてしまった場合、最初に見つかった1つ目が返ってきて2つ目以降は無視される
  // 
  // セレクタの例:
  // - getElementById : idが指定値のものを1つだけ取得できる
  // - getElementsByClassName : classが指定値のものを複数まとめて取得できる
  // - querySelectorAll : CSSセレクタが指定値のものを複数まとめて取得できる ← これがもっともよく使われる
  // 
  // .value: フォーム要素（input, textareaなど）の「入力値」を取得／設定するプロパティ
  // .trim(): 文字列の前後の空白（スペース, 改行, タブ）を削除するメソッド
  // ulとmsgは、「値」ではなく「画面の部品要素（<ul>や<p>そのもの）」を参照するため、値ではなくDOM要素をそのまま変数に代入
  const q = document.getElementById("q").value.trim();
  const url = `${API_BASE}/v1/users/?${qs({ q, limit: 50, offset: 0 })}`;
  const ul = document.getElementById("users");
  const msg = document.getElementById("usersMsg");
  // innerHTML = 要素の「中身のHTML文字列」
  // "" を代入している → 中身を空っぽにして、リストを初期化している
  // ul は定数（参照先の要素を指す）だけど、その中身のプロパティを変更するのはOK
  ul.innerHTML = "";
  // textContent = 要素の「テキスト部分」を表すプロパティ。
  // "読み込み中..." を代入 → その要素の表示テキストが置き換わる。
  msg.textContent = "読み込み中...";

  try { // 正常系の処理
    // fetchはネットワークからデータを取ってくる関数
    // 具体的な役割1: URL を指定して HTTP リクエストを送る
    // 具体的な役割2: サーバーからレスポンスが Promise で返ってくるのでawaitで待つ
    // 返り値resはResponseオブジェクト（ステータスや中身を持っている）
    const res = await fetch(url);
    // !は否定を表す演算子。!res.okは成功じゃないとき
    // throw = 「例外（エラー）を投げる」構文
    // new Error("メッセージ") = エラーオブジェクトを作る
    // 合わせると「エラーを発生させて処理を中断し、catch に飛ばす」という動きになる
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // レスポンスをJSONに変換
    // res.json() はレスポンスの本文を JSON として読み込む（これも非同期）
    // data には JSのオブジェクト/配列になる
    const data = await res.json();
    // データが配列か確認
    // 想定通り「配列」じゃなければエラー扱い
    // これで「APIの返却が壊れていた」場合にも安全に処理できる
    if (!Array.isArray(data)) throw new Error("Unexpected response");
    // DOMにリストを追加
    // forEach でデータの配列を1件ずつ処理
    // document.createElement("li") → 新しい <li> 要素を作成
    // li.textContent = ... で文字列を入れる
    // ul.appendChild(li) で <ul> に追加
    data.forEach((u) => {
      const li = document.createElement("li");
      li.textContent = `#${u.id} ${u.name}`;
      ul.appendChild(li);
    });
    // msg はメッセージ表示用の要素
    // 配列の長さを数えて「○件表示」と表示
    msg.textContent = `${data.length}件表示`;
  } catch (e) { // 正常系の処理のどこかでエラーが出た時の処理
    // エラーが起きたら（ネットワーク失敗、JSON壊れてるなど）ここに来る
    // メッセージに エラー: ... を出す
    // .classList.add("error") でCSSのクラス error を追加（赤字にするなど）
    msg.textContent = `エラー: ${e.message}`;
    msg.classList.add("error");
  }
}

// async = 非同期処理（await が中で使える）
// createUser = ユーザー追加用の関数
// ボタンのクリックイベントで呼ばれるように結びつけられている
async function createUser() {
  // 入力値を取り出す
  // id="newName" の <input> から入力値を取得
  // .trim() で前後の空白を削除
  const name = document.getElementById("newName").value.trim();
  // メッセージの要素（id="usersMsg" の <p> 要素）を取得
  // 表示を「送信中...」に更新して、処理中であることをユーザーに知らせる
  const msg = document.getElementById("usersMsg");
  msg.textContent = "送信中...";
  try {
    // サーバにPOSTリクエスト
    // fetch に第2引数を渡すと詳細なリクエスト設定ができる
    // - method: "POST" → 新規作成リクエスト
    // - headers: { "Content-Type": "application/json" } → JSONを送るよ、という宣言
    // - body: JSON.stringify({ name }) → { "name": "Alice" } のようなJSON文字列に変換して送信
    const res = await fetch(`${API_BASE}/v1/users/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    // ステータス確認。成功（200系）以外ならエラーを投げて catch に飛ばす
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // ユーザーを追加した直後に、一覧を再取得して画面を最新化
    await loadUsers();
    // 入力欄を空に戻す
    document.getElementById("newName").value = "";
    // メッセージを「追加しました」に更新
    msg.textContent = "追加しました";
  } catch (e) {
    // ネットワーク失敗やサーバーエラーならここに来る
    // メッセージにエラー内容を表示
    // CSSの error クラスを付与（赤字などで表示できる）
    msg.textContent = `エラー: ${e.message}`;
    msg.classList.add("error");
  }
}

// async: 中で await が使える
// 名前: loadItems → 「アイテムを読み込む」処理
async function loadItems() {
  // <input id="minPrice"> と <input id="maxPrice"> の入力値を取得
  // まだ文字列（例: "100", "200"）のまま
  const min = document.getElementById("minPrice").value;
  const max = document.getElementById("maxPrice").value;

  // クエリ文字列を組み立てる
  // qs({ ... }) → オブジェクトを key=value&... のクエリ文字列に変換する関数
  // min || undefined: 入力が空なら undefined にする（qs 側で除外されるのでクエリに含めない）
  // 例：
  // 入力が min=100, max=200 → /v1/items/?min_price=100&max_price=200
  // 入力が空 → /v1/items/
  const url = `${API_BASE}/v1/items/?${qs({
    min_price: min || undefined, // ||は論理OR演算子といって、もし左が使えないときは右を使うの意
    max_price: max || undefined,
  })}`;

  // 描画先とメッセージ要素を取得
  // <ul id="items"> … アイテムリストを並べる場所
  const ul = document.getElementById("items");
  // <p id="itemsMsg"> … 状態表示メッセージ（「読み込み中…」「エラー…」など）
  const msg = document.getElementById("itemsMsg");

  // 初期化
  // リストの中身を一旦空にする
  // メッセージを「読み込み中...」に変えてユーザーに処理中と知らせる
  ul.innerHTML = "";
  msg.textContent = "読み込み中...";

  try {
    const res = await fetch(url); // サーバにリクエスト（APIにアクセス）
    if (!res.ok) throw new Error(`HTTP ${res.status}`); // ステータスが200系でなければエラーにする
    const data = await res.json(); // レスポンス本文をJSONに変換 → dataが配列になる

    // dataをDOMに変換
    data.forEach((it) => { // データを1つずつ取り出して、
      const li = document.createElement("li"); // <li>要素を作成し、
      li.textContent = `#${it.id} ${it.name} (¥${it.price})`; // id, name, priceを文字列として入れる
      ul.appendChild(li); // <ul>に追加していく → ブラウザにリスト表示される
    });

    // 件数表示
    msg.textContent = `${data.length}件表示`;
  } catch (e) {
    // 失敗したらエラーメッセージを出す
    // CSSクラス error を付けて見た目を変える（赤字など）
    msg.textContent = `エラー: ${e.message}`;
    msg.classList.add("error");
  }
}

// ボタンにイベントを登録
// document.getElementById("...") → HTML の中から id 属性で要素を探す
// .addEventListener("click", 関数) → 「この要素がクリックされたときに、この関数を実行する」という設定
// 
// 「ユーザー読み込み」ボタンがクリックされたら → loadUsers() 実行
// 「ユーザー追加」ボタンがクリックされたら → createUser() 実行
// 「アイテム読み込み」ボタンがクリックされたら → loadItems() 実行
// 
// .addEventListener("click", 関数)で関数のところをloadUsersとする（loadUsers()としない）理由
// → () がつくと「その場で関数を実行して、その戻り値を渡す」という意味になる。もし戻り値が undefined なら → addEventListener("click", undefined) になってしまって、イベントは登録されない・つまり「ページ読み込み時に即実行」されてしまって、ボタンを押しても反応しなくなる
// ← ()が無いとloadUsers という「関数オブジェクトそのもの」を渡している・ボタンがクリックされたときに あとで呼び出してね という登録になる
document.getElementById("btnLoadUsers").addEventListener("click", loadUsers);
document.getElementById("btnCreateUser").addEventListener("click", createUser);
document.getElementById("btnLoadItems").addEventListener("click", loadItems);

// ページ表示直後にデータを読み込む（初期表示）
// - ページを開いた瞬間に 自動でユーザー一覧とアイテム一覧を表示させる
// - これをしないと最初は空っぽの画面になってしまう
loadUsers();
loadItems();
