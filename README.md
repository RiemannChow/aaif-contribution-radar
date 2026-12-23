# AAIF Contribution Radar

[打开贡献看板](https://riemannchow.github.io/aaif-contribution-radar/) · [近两天的 PR](https://riemannchow.github.io/aaif-contribution-radar/?days=2) · [需跟进的 PR](https://riemannchow.github.io/aaif-contribution-radar/?view=pr&status=attention) · [同步记录](https://github.com/RiemannChow/aaif-contribution-radar/actions/workflows/radar.yml) · [公开数据快照](site/data.json)

RiemannChow 在 [AAIF](https://github.com/aaif) 的个人开源贡献记录。桌面端左侧的「项目贡献」列出全部项目，按当前时间范围内的 PR 数降序排列，零贡献项目也会保留。点击项目名可以筛选概览、PR、Issue 和动态，点击「全部项目」可以恢复。小屏幕上使用顶部的项目选择器。雷达展示所选时间段内 PR 数量最多的四个项目。选择「近 2 天」回看最近 48 小时，在「需跟进」中查看修改请求、冲突、待授权和失败的检查。点击记录查看详情和原始 GitHub 链接。可直接收藏当前项目、状态和日期筛选的链接。导出 CSV 包括当前筛选结果的全部页。

列表中的部分记录配有中文摘要，可搜索摘要和原始标题。详情和 CSV 保留 GitHub 原文。新记录或标题发生变化时直接显示最新原文。

## 统计口径

- [项目清单](projects.json) 收录 10 个项目。以各自组织为范围，覆盖主仓库、SDK、示例等公开仓库。AAIF 组织本身的活动另列。个人 fork 的推送不计为上游贡献，已知 PR 的新提交会按 head 变化记录。
- PR、Issue 按作者和创建时间统计。只有 GitHub 返回合并时间才标为已合并。CI 汇总已报告的 checks 和 statuses，审查展示人工反馈。两者都不能替代上游维护者的合并决定。
- 动态包括本人新建的 PR、Issue，相关评论、审查、关闭和合并，以及能够检索到的公开提交与事件。机器人评论默认排除。时间以北京时间显示。CI 状态变化按采集程序观察到的时间记录。
- 数据只保留必要的公开元数据和链接，不保存评论正文、完整事件载荷或访问令牌。搜索有索引延迟。[公开事件接口](https://docs.github.com/en/rest/activity/events) 的历史窗口和事件类型有限，短时间内多次更新可能合并成一次。已归档历史不会因搜索暂时漏项而自动清除。

## 同步与部署

[GitHub Actions](.github/workflows/radar.yml) 在 main 分支推送时及每小时第 17、47 分钟计划运行，也可以在 Actions 中选择 **Run workflow**。实际执行可能受排队影响。页面打开时每 5 分钟重新读取已发布的快照。数据有变化或完成每日复查时会提交归档，页面上的同步时间以部署时的实际轮询结果为准。

工作流使用仓库自带的临时 GITHUB_TOKEN。采集任务仅需写入本仓库内容，发布任务使用 Pages 和 OIDC 权限。Pages 来源为 GitHub Actions，仅发布 site 目录。核心查询失败时保留上一次快照，辅助接口异常时在同步详情列出缺失项。页面不直接调用 GitHub API。

## 本地开发

使用 Node.js 24，无第三方运行时依赖。在仓库根目录运行测试并预览已保存的快照。

```sh
node --test tests/*.test.mjs
python3 -m http.server 8000 --directory site --bind 127.0.0.1
```

打开 [本地看板](http://127.0.0.1:8000/)。如需重新采集可运行 `node scripts/sync.mjs --stamp`。未认证的公共 API 额度有限，推荐通过 Actions 执行完整同步。不要把令牌放入 site 或提交到仓库。

## 授权与来源

本项目为个人看板，与 AAIF 官方无隶属关系。代码采用 [MIT](LICENSE) 许可。侧栏及浏览器标签页使用 [AAIF 官方品牌包](https://aaif.io/brand) 中的原版黑白标志。AAIF 及其标志为 Linux Foundation 的注册商标。项目标识用于识别相应项目，来源为 [AAIF 项目目录](https://aaif.io/projects) 和 [OpenEnv](https://github.com/openenv/OpenEnv/blob/main/docs/pages/favicon.svg)，权利归各自所有者。Instrument Sans 字体附带 [OFL 许可](site/assets/InstrumentSans-OFL.txt)。
