# afterai.dev

AfterAI株式会社の公開サイト。[Astro](https://astro.build) で静的生成し、GitHub Pages(GitHub Actions)で配信しています。

## 開発

```bash
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # dist/ に出力
pnpm preview   # dist/ をローカル配信
pnpm check     # 型チェック
pnpm test:renderer  # Blog の Markdown 変換のテスト(macOS では JavaScriptCore と V8 で出力が一致するかも確かめる)
pnpm test:blog-images  # Kakiaji が投稿で作り直した画像の見本(scripts/fixtures/kakiaji-images/)がビルドの画像の検査を通るか(Node 23.6 以上)
pnpm test:blog-text    # Blog 記事の本文から取るタイトルと説明文(src/lib/blog-text.ts)(Node 23.6 以上)
```

## 構成

| パス | 内容 |
|---|---|
| `src/pages/index.astro` | トップ(アプリ 3 枚、Weekly 最新号、お問い合わせ) |
| `src/data/apps.ts` + `src/components/AppCard.astro` | トップのアプリ一覧(`/#apps`。旧 `/apps/` はここへリダイレクト)。アプリの説明文・URL・アイコンは `apps.ts` を編集。各アプリのページは `src/pages/apps/` |
| `src/pages/vpp.astro` | AfterAI VPP の紹介と実機 PoC 結果(`#poc`)。プレイヤーは `public/vpp-demo/` |
| `src/pages/blog/` + `src/content/blog/` + `src/lib/blog.ts` | Blog(トップメニュー)。記事を新しい順に並べた一覧と、記事ページ(← → で前後の記事へ)、RSS(`/blog/rss.xml`、本文全文入り)。タイトルと説明文は `src/lib/blog-text.ts`、本文の HTML・画像・OG 画像は `src/lib/blog-post.ts` |
| `src/lib/blog-markdown/` + `src/styles/article.css` | Blog 記事の Markdown → HTML 変換と本文のスタイル。執筆アプリ Kakiaji のプレビューも同じ変換を使う(見た目は Kakiaji のエディタのもの。下の「Kakiaji との共有」) |
| `src/pages/weekly/` + `src/content/weekly/` | AfterAI Weekly のアーカイブ |
| `src/pages/about.astro` / `src/pages/works/` | 会社概要、これまでの活動(Flaps、Maker Faire、遊戯王ライフカウンター) |
| `src/layouts/Base.astro` / `src/styles/global.css` | 共通レイアウト、ライト/ダークのデザイントークン |
| `astro.config.mjs` | 旧 URL(`/ja/*`、`/vpp/demo/` など)からのリダイレクト |
| `_admin/` | 印刷用など運用メモ。`.gitignore` で除外していて、手元にだけある(リポジトリにもサイトにも含まれない) |
| `src/lib/podcast.ts` + `src/pages/weekly/podcast.xml.ts` | 音声付録のポッドキャスト「AfterAI Weekly」の番組情報と RSS(`/weekly/podcast.xml`)。カバー画像は `public/img/podcast/cover.jpg` |
| `public/okiload/` | Mac アプリ Okiload の販売ページ(`/okiload/`、日本語は `/okiload/ja/`)、プライバシーポリシー、返金ポリシー。Kakiaji の `public/kakiaji/` と同じく Astro を通さない静的 HTML で、スタイルは `assets/site.css`(配色はアプリアイコンの夜空・かぶ・提灯から取る)。アイコンと OG 画像は `scripts/okiload-images.sh` で作る。同じフォルダが Sparkle の `appcast.xml` と更新の zip を配信する(下の「Okiload のアップデートを公開する」) |
| `scripts/` | 画像と音声の前処理。`weekly-images.sh`(Weekly 画像の縮小・WebP 生成)、`weekly-audio.sh`(音声付録を m4a に変換)、`og-images.sh`(/vpp/ /about/ と Blog の OG 画像を合成)、`blog-images.sh`(Blog の画像の縮小・メタデータ除去)、`okiload-images.sh`(Okiload のアプリアイコンから、ページのアイコン・favicon・OG 画像を作る。引数は Okiload リポジトリの場所) |

## Blog に記事を書く

1. `src/content/blog/` に `slug.md`(例: `paging.md`)を作る(エディタは何でもよい)。ファイル名(`.md` を除く)が記事の id と URL(`/blog/paging/`)になる。ただし id はファイル名を GitHub の見出しのアンカーと同じ規則で変換したもの: 英字は小文字になり、空白は `-` になり、`.` やたいていの記号(全角も)は消える(`v1.2 Release.md` → `/blog/v12-release/`)。迷わないよう、`a-z`・`0-9`・`-` だけで書く。
2. 先頭の front matter に公開日 `created_at` を書く(必須)。書き直したら更新日 `updated_at` も書く(無ければ公開日と同じ扱い)。値は時差つきの日時を引用符で囲む(囲まないと YAML が日時に変換して時差が消え、ビルドが失敗する)。ページには書き手の時差での日付が出て、更新日は公開日と違う日のときだけ出る。
   ```
   ---
   created_at: "2026-11-20T14:03:12+09:00"
   updated_at: "2026-11-25T09:30:00+09:00"
   ---
   ```
3. 本文は `# タイトル` の行から書き始める。その見出しがページのタイトルになる。最初の段落の冒頭が検索結果・リンクプレビュー・RSS 用の説明文になる(見出しの次の行から空行なしで書いた本文も最初の段落)。リンクプレビューの画像は記事の最初の画像、無ければ `public/img/og/blog.png`。
4. 名前が `_` で始まるファイルは下書きとして公開されない。公開するときにファイル名から `_` を外す。
5. push すると Blog の一覧に公開日の新しい順で並ぶ。記事ページの ← → で前後の記事へ移る。

front matter に `title` / `description` を書けば、上の自動の値より優先される。front matter に `slug` は書かない(書くと変換されずにそのまま id になる)。

Kakiaji から投稿した記事は、GitHub の API で `main` に直接コミットされる(設計: `../kakiaji/docs/blog-publishing.md`)。手元の clone で作業する前に `git pull` する。

### 画像

1. 記事ごとのフォルダ `src/content/blog/<記事のファイル名から .md を除いたもの>/` に置き、`![説明](./paging/写真.jpg)` のように参照する。名前に空白があるときは `![説明](<./paging/写真 1.jpg>)` と書く。
2. コミットの前に `scripts/blog-images.sh` を実行する(要 `brew install imagemagick`)。向きを正し、色を sRGB に変換し、幅 1600px まで縮小し、EXIF などのメタデータ(撮影位置・機種・日時)をすべて消して上書きする。HEIC は JPG に変換する(参照は自分で `.jpg` に直す)。
3. このリポジトリは公開されているので、整っていない画像(幅 1600px 超、メタデータ付き、HEIC)が `src/content/blog/` の下に 1 枚でもあると、記事から参照していなくてもビルドが失敗する(`src/lib/blog-images.ts`)。
   この規則(最大幅、JPG の品質、使える拡張子、禁じるメタデータ)は `src/lib/blog-rules.json` に書いてあり、ビルドの検査と Kakiaji はそのすべてを、`blog-images.sh` は最大幅・品質・探す拡張子を使う(メタデータは規則にかかわらずすべて消す。GIF と AVIF は直さずに知らせる)。拡張子を変えたら、`src/lib/blog-post.ts` の画像の glob と、`blog-images.sh` の形式ごとの処理(`case`)も直す。
4. ページでは 400 / 800 / 1600px の WebP(`srcset`)として配信される。参照先が見つからなければビルドが失敗する。

書き方の決まり: 改行 1 つでは段落を分けない(日本語どうしの行は空白なしでつながる)。`"…"` `--` `...` は “…” – … になる。本文に書いた HTML は出力されない。コードブロックは Shiki で色が付く。

### Kakiaji との共有

執筆アプリ Kakiaji(`../kakiaji`)のプレビューは、このサイトの変換処理(`src/lib/blog-markdown/`)をそのまま JavaScriptCore で動かし、Markdown を公開ページと同じに解釈する。見た目は Kakiaji のエディタのもので、サイトのスタイルは使わない(2026-12-04 から。それまでは Kakiaji の自分用のビルドが `global.css` + `article.css` で公開ページと同じ見た目にしていた)。Blog への投稿でも、同じパーサーで画像の参照を一覧にして書き換え(`src/lib/blog-markdown/publish.ts`)、画像の規則(`src/lib/blog-rules.json`)で検査する。これらを変えたら:

1. `pnpm test:renderer` で、期待どおりの出力になること、JavaScriptCore と V8(Node)で出力が一致することを確かめる。
2. Kakiaji のリポジトリで `make sync-renderer` を実行し(`pnpm build:renderer` が `Resources/Renderer/` に JS と規則の JSON を書き出す)、Kakiaji 側でコミットする。
3. 画像の規則(`blog-rules.json`)や検査(`blog-images.ts`)を変えたら、同期のあとで Kakiaji をビルドし直して見本を作り直し(`../kakiaji/.build/debug/Kakiaji --blog-samples scripts/fixtures/kakiaji-images`)、`pnpm test:blog-images` を通す(幅の規則を変えたら、テストの期待する大きさも直す)。

変換処理は Node 専用・DOM 専用の API を使わないこと(JavaScriptCore で動かなくなる)。

## Weekly に新しい号を追加する

1. 画像を `public/img/weekly/ja/volN-ja.jpg` に置く(無ければ `public/img/weekly/en/volN-en.jpg` が使われる)。
2. `scripts/weekly-images.sh volN` を実行する(要 `brew install imagemagick webp`)。JPG を幅 1600px に縮小し、一覧・号ページが使う WebP(400/800/1600px)を隣に生成する。生成物も一緒にコミットする。
3. `src/content/weekly/issues.json` に `{ "id": "volN", "number": N, "slug": "volN", "date": "YYYY-MM-DD" }` を追加する(`date` は紙面右上に手書きした発行日。一覧のカードに出る)。
4. 文字起こしがあれば `src/content/weekly/transcriptions/volN.md` を置く(任意)。

## 号に音声(ポッドキャスト「AfterAI Weekly」)を付ける

1. iPhone のボイスメモなどで録音し、Mac に送る。
2. `scripts/weekly-audio.sh volN <録音ファイル>` を実行する。AAC 64kbps モノラルに変換して `public/audio/weekly/volN.m4a` に置く(macOS 標準の afconvert を使う)。
3. `src/content/weekly/issues.json` の該当号に `"audio": { "date": "YYYY-MM-DD" }` を足す。`"title"`(既定は「AfterAI Weekly Vol.N」)と `"description"`(番組ノート)も書ける。
4. push すると号ページにプレイヤーが出て、一覧にヘッドホンの印が付き、`/weekly/podcast.xml` にエピソードが増える。Spotify(https://open.spotify.com/show/0vCoTOQ87A6zBSC5mrIwbA)はこの RSS から取り込む(数時間かかることがある)。Substack の号に埋め込むときは、Spotify に出たエピソードの URL を貼る。

音声ファイルと `audio` の片方だけがあるとビルドが失敗する。公開したエピソードを別の号に付け替えないこと(エピソードの ID が号から作られるので、アプリで新しいエピソードとして出し直される)。

## Okiload のアップデートを公開する

Okiload(リポジトリは `AfterAILab/okiload`)は 1 日 1 回 `https://afterai.dev/okiload/appcast.xml` を見て、そこに載った zip で自分を更新する(Sparkle)。手順の全体は、そのリポジトリの `docs/release-checklist.md`。

1. Okiload のリポジトリで `make release … && make notarize && make appcast` を実行する。`dist/` に `appcast.xml` と `Okiload-<版>-<ビルド番号>.zip` ができる(差分の `.delta` ができることもある)。appcast の各項目には zip の EdDSA 署名が入る。`generate_appcast` は既定で appcast に新しい 3 版だけを載せ、差分の元にも使わない古い zip は `dist/old_updates/` に移す。
2. `dist/appcast.xml` と、それが指す zip・`.delta` を全部 `public/okiload/` にコピーし(`dist/old_updates/` はコピーしない)、コミットして push する。`*.zip` は `.gitignore` で除外しているが、`public/okiload/` 直下の zip だけは例外にしてある。販売ページ(`public/okiload/index.html` と `ja/index.html`)のダウンロードボタンも新しい zip に向け直す。
3. 配信を確かめる: `curl -I https://afterai.dev/okiload/appcast.xml` が 200 で、appcast に書かれた zip の URL がダウンロードできること。

`appcast.xml` は署名ごと `make appcast` が書くので、手で直さない。

## デプロイ

`main` に push すると `.github/workflows/deploy.yml` がビルドして GitHub Pages に配信します。
リポジトリ設定の Pages の Source は **GitHub Actions** にしておく必要があります。
