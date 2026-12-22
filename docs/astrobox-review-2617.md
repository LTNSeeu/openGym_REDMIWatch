# 开炼：AstroBox #2617 复审准备

2026 年 12 月 4 日核对，[PR #2617](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2617) 已关闭，未合并。最后送审包是 1.0.12（构建 13），仅申报 REDMI Watch 5 标准版。

- 首次提交 #2493 因直接修改目录 CSV 被拒。随后用 AstroBox CreatorConsole（ABCC）提交了 #2617。[首次审核意见](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2493#issuecomment-7209753947)
- #2617 要求修改[封面](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2617#pullrequestreview-6101880539)、[包名](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2617#pullrequestreview-6101880889)和[穿戴设备交互](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2617#pullrequestreview-6101881960)。审核员因未收到后续回复关闭了 PR，并邀请修改后在原 PR 留言请他重开。使用 ABCC 更新后，逐项勾选已修复的审核意见，再核对 `fixed` 标记。[关闭说明](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2617#issuecomment-7385648362)

## 封面

- 依据 [封面指南](https://abox.run/blog/resource-cover-guide) 采用图文分栏：左侧仅保留「开炼」「抬腕记组」和设备名，右侧用原应用界面截图。先看 240×160 缩略图，再看大图。
- 输出为 1200×800 PNG，低于 600 KB；源脚本 `watch-app/scripts/make-astrobox-cover.py`。本地输出在 `watch-app/dist/astrobox-review-2617/`。封面采用当前调试构建记组后的休息页截图；正式包确定后重拍预览图。

## 手表交互

- 依据 [AstroBox 4.4](https://abox.run/docs/creator-tools/resource-std/content#44-穿戴设备体验) 和 [小米多屏指南](https://iot.mi.com/vela/quickapp/zh/guide/design/multi-screens.html)，以 432×514 真机为准。PC 独立训练和手机同步训练共用清楚的界面层级：「完成本组」优先；调整重量、次数使用清晰的数值；上一/下一动作、跳过组（手机同步页）及结束训练移入「更多」，不再挤在主按钮下面。
- 复审前的真机验收：选动作单 → 调重量和次数 → 记一组 → 查看及跳过休息 → 结束并查看待同步 → 重连原设备并确认该训练已入库。另测长动作名、有氧、单侧、多组、系统返回；检查主按钮不挡、圆角不裁字、跳过要二次确认、不会把跳过误记为完成。预览素材应使用本次构建实际运行效果。
- 审核未指出具体失败页面。界面调整是对现有实现的走查，不将推测写成审核员的原意。
- 12 月 4 日用 `node --test watch-app/test/*.test.mjs` 复跑现有工作区，184 项手表自动化测试全通过。此前在 REDMI Watch 5 模拟器验证了选动作单、调重量、完成本组、显示休息倒计时，以及新版「更多」的打开与返回。本次 ADB 未列出设备，真机触控、安卓互联与正式包尚未复验。

## 复审提交前核对版本

- 关闭时的 PR 固定引用 `eaae1b3`。清单标注 1.0.12（构建 13），线上 RPK 与本地 `home-connection-1.0.12` 的 RPK 的 Git blob 哈希一致。该提交的商品简介、动作单截图文件名、README 和源码 manifest 仍引用 1.0.10。复审需更新 PR 引用的资源提交，才能让审核员看到本地的新改动。[上次送审清单](https://github.com/LTNSeeu/openGym_REDMIWatch/blob/eaae1b30eec93e689967c6d018282cea187eb9b7/manifest_v2.json)
- 等正式构建确定后，统一 RPK 的内嵌 manifest、商品版本、下载路径、简介、更新日志和 README。从该构建重拍动作单、训练和休息页，替换旧预览并确认清单链接可打开。更新原 PR 的 CreatorConsole 载荷后，检查目录条目指向的新提交、资源 ID、版本及素材；不要提前把调试包当成正式包。
- 若最终必须更换应用 ID，先用旧签名配对和一条合成训练验证待同步记录在原设备恰好入库一次（重连重试不新增），再装同 ID、同证书的新版手机端和手表端，验证读动作单、记组、断线补传及重试去重。导出/导入仅在本项目实测可用后作为备选；不卸载已有数据的版本。

## GitHub 发布归属

- GitHub 显示名可与登录名分开。#2617 关闭时的 `resource.csv` 仍是 `repo_owner=nine-orders`。若未来更换登录名，复审前核对新提交里的 `repo_owner` 等于实际登录名，合并后确认登录新账号仍能在 CreatorConsole 管理该资源。暂存目录里保留旧用户名不等于 CSV 没更新。
- [CreatorConsole 0.5.3 的资源过滤](https://github.com/AstralSightStudios/AstroBoxCreatorConsole/blob/v0.5.3/app/logic/publish/resources.ts#L232-L242) 按完整用户名匹配；编辑时[可沿用旧仓库属主](https://github.com/AstralSightStudios/AstroBoxCreatorConsole/blob/v0.5.3/app/routes/resource/publish/new.tsx#L2738-L2753)。由源码推断，旧链接即使重定向成功，资源也可能不在新账号的管理列表里；未实测改名。如果工具仍写旧属主，先请维护者确认原 PR 的修正路径，不手工改目录。
- 若用 [CreatorConsole 0.5.3](https://github.com/AstralSightStudios/AstroBoxCreatorConsole/releases/tag/v0.5.3)，希望资源出现在首页推荐流和目录时核对「正常公开」；能通过直链打开不等于对目录公开。

## 包名决策

- [Oracle 命名约定](https://docs.oracle.com/javase/tutorial/java/package/namingpkgs.html)：用维护者可使用的域名倒序作为前缀，末尾加项目名；小写、避免关键字，按需把域名中的连字符转换为下划线。现名 `ch.duartesantos.opengym` 已呈反向 DNS 结构；需确认审核员介意的是上游命名空间还是其他命名要求。
- 优先用由适配项目维护者控制的域名。若没有自有域名，可询问审核员是否接受 GitHub Pages 账号命名空间；例如以 `nine-orders.github.io` 为基准得到候选 `io.github.nine_orders.opengym`，但此候选尚未获确认，不应用于正式构建。
- 确定新名后，同时检查手表 `manifest.json.package`、安卓最终 `applicationId`、互联通道的硬编码或打包检查、下载和安装说明、以及 AstroBox 的 `item.id`。Android 代码的 Java 包 / Gradle namespace 与最终应用 ID 可不同，不做盲目全仓替换。[小米互联要求](https://iot.mi.com/vela/quickapp/zh/features/network/interconnect.html) 是 APK 与 RPK 包名和签名一致；[AstroBox](https://abox.run/docs/creator-tools/resource-std/content) 要求快应用资源 ID 与 RPK 包名一致。
- 改应用 ID 按新安装处理，不能假定旧数据会迁移。先在原版本同步或导出尚未上传的训练，保留旧包和原数据；真机测试新旧包是否并存、新包能否重新配对、记录是否到账。不要为测试卸载用户手表上的旧版。
- 在 CreatorConsole 的原 PR 处理复审。相同审核员在 [#2619](https://github.com/AstralSightStudios/AstroBox-Repo/pull/2619#pullrequestreview-6101910703) 给出同样措辞；该作者在[原 PR 内将目录 ID 从 `cn.cafestella.qihe` 改为 `cn.qihe.cafestella` 并更新资源提交](https://github.com/AstralSightStudios/AstroBox-Repo/commit/725140175f389be9a37f6dc87849ad36b58eb293)，之后同一 PR 获批。这证实首发复审可以在原 PR 改 ID，不足以判断 `ch.duartesantos.opengym` 哪一段被拒。若本机 CreatorConsole 的字段锁定，先问维护者，不自行多开 PR 或手工改目录。变更包体后递增版本号，用正式证书构建并真机回归再送审。

## 2026-12-22 复审更新

- GitHub 登录名已改为 `LTNSeeu`，本地 `origin` 已同步指向 `LTNSeeu/openGym_REDMIWatch`。
- 应用包名已改为 `io.github.ltnseeu.opengym`（Java 包名与 Gradle `namespace` 保持 `ch.duartesantos.opengym`），手表版本升至 `1.1.0`（内部版本号 `14`），并已同步更新 `manifest_v2.json` 和文档链接。
- 已使用原正式签名证书（SHA-256 `dd3e02e3821127553a44761800552ac9baab2a4875f35a1f5437134b8195fbd2`）重新构建手表正式 RPK（`downloads/openGym-RedmiWatch5-LTNS-1.1.0.rpk`）和对齐包名的安卓正式 APK（`watch-app/dist/release-1.1.0/android/openGym-watchhub-LTNS-1.1.0.apk`，1.4.3 / 31），并另附调试 RPK。
- 重新送审前待办：真机安装验证新包与旧包并存、重新配对及同步入库；使用 1.1.0 实际运行界面重拍封面与预览图（`media/cover.png` 与 `preview`）；通过 ABCC 更新原 PR 时核对目录记录的 `repo_owner=LTNSeeu` 和 `id=io.github.ltnseeu.opengym`。
