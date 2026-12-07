# 语料库

这里放的是**派生物**，不是原文。

每本书一个目录，五个文件：`manifest.json`（章节与字符偏移）、`quotes.json`（三行示例）、`exemplars.json`（可用作习惯训练的短句池）、`formula.json`（量出来的比例），以及 `full.txt`。前四个提交进仓库，`full.txt` 不提交 —— 它由原文拼成，体积大，而且原文是别人的作品。

## 原文放哪

默认读 `D:/DaShaoHuo/downloads/<书名>`。一本书一个目录，里面是 `001_序.txt`、`002_上巻.txt` 这样的按章文件，三位数字前缀决定顺序。

换个位置就设环境变量：

```sh
MMK_CORPUS_SOURCE=/path/to/your/library node scripts/gen-corpus.mjs --book genji
```

`--from <目录>` 优先级更高，可以直接指某一本的目录：

```sh
node scripts/gen-corpus.mjs --book genji --from /path/to/源氏物語
```

## 重建

原文不在时，`--check` 打印一句「source … is absent, nothing to compare」就退出，不算失败 —— 一台没下载过原文的机器不该因为缺原文而让 `npm run verify` 红掉。

原文在手时：

```sh
node scripts/gen-corpus.mjs --book genji        # 重写 rules/corpus/genji/
node scripts/gen-corpus.mjs --book genji --check  # 只核对，不写
```

内建的八本：`genji`（源氏物语，764108 字）、`suzumiya`（凉宫春日系列，1469947 字）、`kojiki`（古事记，50326 字）、`manyo`（万叶集，252774 字）、`shishuo`（世说新语，77205 字）、`nahan`（呐喊，76613 字）、`spice`（狼与香辛料，3191018 字）、`bread`（面包与自由，162567 字）。

`bread` 是唯一一本整本不进仓库的。克鲁泡特金的原作早已公版，巴金的中译还没有 —— 译者 2005 年去世，按五十年的算法要到 2055 年。这本书的 `quotes.json` 与 `exemplars.json` 存的是原句，所以 `rules/corpus/bread/` 整个目录都写在 `.gitignore` 里，仓库从这一本上不留任何东西。没有这个目录的机器会照常跳过它，走的是任何缺源目录都会走的那条路，所以 `check:generated` 可以点它的名字而不必知道它特殊。

字数是去掉空白之后的字符数，所以同一本书会比你数文件大小时看到的少约 5%，那 5% 是换行。中日文的比例不能直接横比，万叶集的数字只贡献句子形状，不贡献比例。世说新语与呐喊是繁体，而套语表是用简体写的，所以它们的 `stockPhrases` 天然偏低 —— 派生文件里的 `note` 写着这一点，别把那个数字当成发现。

## 换成自己的库

要加一本，在 `scripts/gen-corpus.mjs` 的 `BOOKS` 里加一条：`dir` 是 `rules/corpus/` 下的目录名，`from` 用 `sourcePath('<你的目录名>')`，`splitVolume` 决定章节名是否按 `卷名__章节名` 拆开，`lineQuotes` 给没有句号的诗集用。

派生出来的四个文件可以提交 —— 它们是量出来的数字和挑出来的句子，不是原文。`full.txt` 会一直被 `.gitignore` 挡住。
