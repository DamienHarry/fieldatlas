# FieldAtlas

[试用分段安排](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows-zh) · [试用两次实验](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route-zh) · [English](README.md) · [规划算法与边界](docs/planner.md)

**总共空闲 53 分钟，为什么 38 分钟的课却学不完？** 四段空档分别有 14、13、16、10 分钟。先学 6 分钟加速度，接下来要学的简谐振动模型需要连续 14 分钟，第二段恰好短了一分钟。把第一段的 1 分钟挪到第二段，就可以共用模型，省去两条公式。学习用时从 **48 分钟降到 38 分钟**。

[![固定四段空档时需要学习 48 分钟，允许挪用 1 分钟就可以少学 10 分钟。](docs/windows-zh.png)](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows-zh)

## 如果有些时间不能挪

- [允许挪用 1 分钟](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#minute-zh)，总空档仍是 53 分钟。白线标出了调整前的时长。
- [锁住第二段](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#locked-zh)，这一段就不能借出或接收时间。想走 38 分钟的路线，最少需要挪 6 分钟。试着把第三段的 6 分钟给第一段。
- [要求在前两段做完单摆](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#early-zh)，再分别调整学习上限、可挪用分钟和截止时段。页面会区分能挪来的时间和还需增加的时间。

选择「分段学习」并导入自己的 Markdown。按顺序填写 1 至 16 个时段，可以给不同目标设置不同期限。一节课需要连续完成，先修课可以放在同一时段的前面。选中目标及相关先修课和可选路径合计最多 30 个主题。[例题和算法说明](docs/windows.md)列出了验证方法和搜索限制。

## 如果时间是连续的

**只有 40 分钟，能完成单摆和弹簧两个实验吗？** 分开准备最快要 22 和 26 分钟。两套准备工作没有重复内容。换个顺序，先学两次实验都能用的振动模型，合起来只需 **38 分钟**。

下载 [index.html](index.html)，用浏览器打开，点「中文学习规划」即可离线试用。页面会检查 Markdown 笔记里的先修关系，按你指定的时长和目标找出总用时最短的学习路线。无需安装、账号或外部服务。

[![单摆和弹簧实验分别准备共 48 分钟，一起规划用 38 分钟，剩余两分钟。](docs/route-zh.png)](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route-zh)

## 试着改一个条件

| 操作 | 预期结果 |
| --- | --- |
| 保留[示例](examples/labs-zh.md)中的设置 | 加速度 6 分钟 → 简谐振动模型 14 分钟 → 单摆实验 8 分钟 → 弹簧实验 10 分钟。 |
| 在简谐振动模型下点「跳过这节会怎样？」 | 会显示需要两条公式的 48 分钟方案。原路线和勾选仍保留。 |
| 将单摆公式改为「已掌握」 | 弹簧实验直接用弹簧公式更省时，总用时变成 34 分钟。 |
| 还原选择和时长，再把加速度从 6 分钟改成 16 分钟 | 两个方案都要 48 分钟。切换方案，查看哪些课可以替换。 |

## 换成自己的笔记

展开「导入或编辑 Markdown」。粘贴文本，或选择一批 UTF-8 文件，再点「应用草稿」。第一篇默认是目标。可继续添加目标、标记已掌握的知识或跳过不方便学的章节。每个主题在一条路线里只计时一次。时间上限留空时只计算总时长。

```markdown
# 记录实验
@minutes 8
@needs 安全操作
@oneof [[看演示]] [[自己练习]]

# 安全操作
@minutes 3

# 看演示
@minutes 12

# 自己练习
@minutes 9
```

这四篇笔记的最短路线是安全操作、自己练习、记录实验，共 20 分钟。

- 每个一级标题开始一篇笔记。普通的 `[[链接]]` 仅表示关联。`@needs 名称`、`@needs [[名称]]` 或 `先修知识：[[名称]]` 表示必学的先修课。
- `@oneof` 单独占一行，后面至少给出两个用空格隔开的链接。同一行满足任意一个就可以，不同行分别都要满足。已掌握的主题不计时，也不再追溯它的先修课。
- `@minutes` 填 1 至 1,440 的整数，省略时按 10 分钟估算。页面上的调整只用于本次规划。结果取决于输入的估计，不含课间休息。
- 支持 1 至 8 个目标。相同的一组课即使顺序不同也只算一种。页面最多展示 6 种并列方案，并标明所有最短组合共有的步骤数。若搜索超限，会提示缩小范围。
- 单批最多 256 个文件、总计 2 MB，草稿最多 100 万个 UTF-16 单元。单篇文件也可用文件名链接。保留导入时的边界注释，避免文件作用域混淆。遇到重名、缺失链接或循环依赖，请按页面提示检查。
- 初始英文地图可查看主题的前置条件和下游影响。先点 **Build map**，再点 **Plan from the built map**，即可把建好的地图和当前选中主题带入规划页。地图的普通学习顺序只沿必学关系展开。

## 学完之后

「下载清单」保留步骤编号、笔记名称、原笔记序号和计划时长。勾选实际学完的步骤，展开「完成后安排复习」。连续学习填一个学习日，分段学习可以为每段填写实际日期，未填写的时段使用统一日期。下载 `study-dates.json`。每次最多导出 24 项，首尾学习日最多相隔 358 天。到 [Review Calendar](https://damienharry.github.io/review-calendar-ics/#balance) 用打开 JSON 的功能导入，即可安排复习。

日期文件只写入 `Step 01` 这样的编号和日期。在本机保留清单，用编号查回名称。改动规划条件、切换方案都会清空勾选。页面不保存笔记，刷新前请保留原稿。

## 命令行和验证

仓库根目录使用 Node.js 22 以上版本，无需安装 npm 包。

```sh
node route.cjs examples/labs-zh.md --goal 单摆实验 --goal 弹簧实验 --budget 40
node route.cjs examples/labs-zh.md --goal 单摆实验 --goal 弹簧实验 --windows 14,13,16,10 --lock 2 --move 6
node route.cjs examples/labs-zh.md --goal 单摆实验 --goal 弹簧实验 --windows 14,13,16,10 --by 单摆实验 2 --move 6
node route.cjs examples/labs-zh.md --goal 单摆实验 --goal 弹簧实验 --avoid 简谐振动模型 --markdown
node build.cjs --check
node --test test.cjs route.test.cjs segments.test.cjs
```

`--windows` 按时间顺序列出空档分钟数，`--move` 是可挪用总量，`--lock` 锁定一段时长，`--by` 限定目标最迟在哪段完成。时段从 1 开始编号。安装 Python Playwright 和浏览器后，可用 `python checks/windows.py chromium firefox webkit` 复查操作和下载。

`--goal`、`--known`、`--avoid` 可以重复使用，填写唯一的主题标题。默认 JSON 中的主题编号从 0 开始，省略名称，但保留关系和用时信息。`--markdown` 会写出名称。退出码 0 代表能按时完成，1 表示超时或无法完成，2 表示输入有误或搜索超限。

还可以用 [Phase Loom 对照实验](examples/oscillator/README.md) 检查数值误差，或下载[单摆计算笔记](examples/pendulum/README.md) 区分小角度近似误差和时间步长误差。

[MIT 许可证](LICENSE)。示例笔记和代码由本项目编写。
