# Presentation Remote

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-presentation-remote/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-presentation-remote/)

PCで開いたPowerPoint（.pptx）やPDFを、スマホで操作できます。

[ブラウザーで開く](https://ttomohisa.github.io/htmlapps-presentation-remote/) · [ダウンロード](https://github.com/ttomohisa/htmlapps-presentation-remote/releases/latest) · [English README](README.md)

![PCでPowerPointの資料を開いた状態。中央にスライド、左に一覧、右に発表操作とタイマー。](assets/screenshot.png)

[スマホの開始画面を見る](assets/screenshot-mobile.png)

現在のリリース：**v1.1.3**。[変更履歴](CHANGELOG.md)の「Unreleased」は開発中の変更です。

## 主な機能

- スマホでページ送り、スライド番号の指定、画面の暗転ができます。ポインターは指で動かすほか、対応端末ではスマホの傾きでも操作できます。
- スマホの **Presenter View** には、現在と次のスライド、PowerPointの発表者ノートが表示されます。ノートは折りたたみや文字サイズの変更（11〜19 px）ができます。
- PCとスマホで経過時間、残り時間、超過時間を確認できます。スマホを接続せず、PCだけでも発表できます。

## 使い方

PCとスマホを、端末同士で通信できる同じWi-Fiなどに接続します。両方で同じバージョンを開いてください。**QRコードや接続コードにはネットワーク情報が含まれることがあります。投影や画面共有を始める前に、信頼できる端末同士で接続してください。**

1. **PC** で資料を選ぶか、画面にドロップします。スライド下の「互換性チェック」で要確認の番号を選ぶと、該当するスライドに移動できます。
2. **PC** で「スマホを接続」を押し、接続用のQRコードを表示します。
3. **スマホ** で「スマホで操作」を選び、アプリ内のカメラでPCのQRコードを読み取ります。複数に分かれている場合は、自動で切り替わるので、読み取りが終わるまでかざしてください。
4. **PC** で「スマホの返答QRを読み取る」を押します。カメラの映像が出たら、**スマホ** で「返答QRを表示する」を押し、スマホの画面をPCのカメラに向けます。
5. 接続を確認し、**PC** で「プレゼン開始」を押すと全画面になります。時間を計る場合は、別途「本番開始」を押します。

**カメラが使えない場合**は、手動入力欄を開きます。PCの接続コードをスマホに貼り付けて「接続情報を使う」を押し、「返答QRを表示する」で返答コードを作ります。今度はスマホの返答コードをPCに貼り付け、「返答を適用」を押します。コードは他の人に見えない方法で渡してください。

### 発表中の操作

- **スマホ**：「次へ」「戻る」または左右スワイプで移動します。スライド番号をタップすると直接移動できます。「その他」でスワイプをオフにできます。再読み込みするとオンに戻ります。
- **ポインター**：傾きで動かすときは最初に位置を調整します。必要に応じてポインターを固定したり、感度や手ぶれ補正を調整したりできます。
- **操作の確認**：「PCに反映済み」はPC側の処理が完了した合図です。接続が切れたり、10秒以内に確認が取れなかったりすると「反映を確認できません」と表示します。自動再送はしません。すでに反映されている場合があるので、もう一度押す前にPC画面を確認してください。
- **タイマー**：PCのタイマー欄か、スマホの「その他」で持ち時間を選び、「適用」で確定します。「設定なし」、既定の時間、1〜180分の整数から選べます。一時停止・再開・リセットもできます。時間を過ぎてもスライドは止まりません。資料を替えると持ち時間を残して計測をリセットします。
- **PCのキー操作**：→・↓・Page Down・Spaceで次へ、←・↑・Page Upで戻ります。Home／Endで先頭／末尾、Bで暗転、Fで全画面を切り替えます。全画面はEscでも終了できます。ダイアログや入力欄などの操作中はショートカットが無効になります。
- **終了**：スマホの「その他」→「接続画面へ戻る」で切断します。PCのページを再読み込みすると資料、接続、タイマーの設定がリセットされます。

### うまくいかないとき

- **接続できない**：「接続診断の詳細」で接続候補や通信の試行状況を確認できます。ゲストWi-Fiの端末分離、VPN、ファイアウォールなどで直接通信できないことがあります。同じWi-Fiでも、端末間の通信が許可されているか確認してください。Android 17以降のChromeでは、設定に「付近のデバイス」などの権限がある場合は確認してください。
- **接続が切れた**：PCで発表を続けられます。自動復帰しないときは、スマホで「再接続する」を押し、接続をやり直します。
- **プレビューやノートだけが表示されない**：「プレビュー・ノートを再試行」が出たら押してください。読み込み済みの内容を残し、失敗した分だけ再取得します。

## プライバシーと通信

- **元の資料ファイル**はPCのブラウザーで開きます。サーバーにアップロードしたり、スマホにファイルごと送ったりしません。
- **接続先のスマホ**とはWebRTCで直接通信します。ファイル名、形式、スライド番号・枚数、タイマーの状態などを共有し、操作やポインターの情報をやり取りします。
- **初回はPresenter Viewがオン**です。現在と次のスライドの低解像度画像と、現在のスライドの発表者ノートもスマホに送ります。ノートを閉じていても送信されます。「その他」でPresenter Viewをオフにすると、新たな画像やノートの要求が止まります。すでに届いた内容は取り消せません。内容を共有できない場合は、スマホを接続せずPCだけで使ってください。
- 公開版はQRコードまたは手動入力で接続情報を交換し、接続用サーバーや外部のSTUN／TURNサーバーを使いません。Web版は最初にHTMLを取得します。読み込み後に外部CDNや解析サービスへの通信は行いません。
- 言語、Presenter View、ノートの文字サイズ、振動、モーションポインターの設定は、利用可能な場合にブラウザーに保存します。資料やプレビュー、ノート、接続コードは設定として保存しません。

## 対応ブラウザー

PCでは最新版のChromeまたはEdgeを推奨します。スマホとの接続には両端末でWebRTCのデータ通信が必要です。カメラや傾き操作を使う場合はHTTPSで開き、必要な権限を許可してください。Safari、Firefoxを含め、カメラ、傾き、振動、画面のスリープ防止、全画面表示の対応はブラウザーやOSによって異なります。

## 制限事項

- 1ファイル150 MBまでです。ページ数が多い資料や複雑な資料ではメモリが不足することがあります。
- PowerPointは静止画として表示し、アニメーションや動画・音声は再生しません。フォント、図形、グラフなどが元と異なる場合は、PowerPointからPDFに書き出してお試しください。PDFではPowerPointの発表者ノートは表示できません。

## 単一HTMLとオフライン利用

配布ZIPを展開し、通常版の `index.html` または自己展開版の `index.self-extract.html` を開きます。どちらも1ファイルで動作します。圧縮データの展開に対応したブラウザーを使ってください。PCだけならインターネットに接続せず、ローカルファイル（`file://`）から発表できます。ブラウザーの制限でローカルの資料が開かない場合は、最新版のChromeやEdge、またはWeb版をお試しください。スマホ操作には端末間の通信が必要です。

右上の「？」で「使い方と注意事項」を開きます。「×」、Esc、枠の外のクリックで閉じられます。末尾の「アプリ情報」でバージョン、MITライセンス、生成日時（UTC）を確認できます。「ライセンス全文」「使用ライブラリ・ライセンス」はオフラインでも読めます。スマホではページ下部のフッターを省略しています。

## 開発とビルド

ソースを取得し、Windowsで `build-standalone.bat` を実行します。PowerShellと `tar.exe` が必要です。初回は `dependencies.json` で指定したパッケージをダウンロードし、以降はキャッシュを使います。`src/index.template.html` を編集し、`dist/index.html` と `dist/index.self-extract.html` を再生成してください。

PowerShellでリポジトリを検査し、管理対象のHTMLをビルド結果で更新してから、別途Node.js 18以降でテストします。

```powershell
.\scripts\check-repository.ps1
Copy-Item dist/index.html presentation-remote.html
node scripts/test-all.mjs
```

- ビルド後、PlaywrightとChromiumがあれば `node scripts/v110.browser.cjs` で合成PDFを使った端末間通信、タイマー、QR読み取り枠を検証できます。画面幅ごとの表示は `node scripts/mobile-footer.browser.cjs` で検証します。[オフライン検証手順](https://github.com/ttomohisa/htmlapps-presentation-remote/blob/main/VERIFY_OFFLINE.md)も参照してください。
- GitHub Pagesの公開元をGitHub Actionsに設定すると、`main`へのプッシュまたは手動実行時に、Pagesワークフローがビルドを検査し、`dist/` を公開します。
- **開発用の例外**：`start-dev.bat` は一時的なCloudflare Quick Tunnelと開発用サーバーを使って接続情報を交換します。配布版の手動接続とは異なります。実際の資料や接続情報を公開しないでください。

[開発に参加する](https://github.com/ttomohisa/htmlapps-presentation-remote/blob/main/CONTRIBUTING.md)

## ライセンスと第三者ライブラリ

Copyright © 2026 ttomohisa · [MIT License](LICENSE)

| ライブラリ | バージョン | ライセンス | 用途 |
| --- | ---: | --- | --- |
| qrcode-generator | 1.4.4 | MIT | 直接接続用QRコード生成 |
| jsQR | 1.4.0 | Apache-2.0 | QRコード読み取りのフォールバック |
| @aiden0z/pptx-renderer | 1.2.4 | Apache-2.0 | PPTX解析 / 主描画 |
| pptx-svg | 0.6.5 | MIT | PPTX互換フォールバック |
| pdfjs-dist | 6.3.289 | Apache-2.0 | PDF解析 / Canvas描画 |

同梱ライブラリやフォントのライセンスは[第三者ライブラリの表記](THIRD_PARTY_NOTICES.md)をご覧ください。
