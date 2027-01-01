# 开源贡献雷达

[打开贡献看板](https://riemannchow.github.io/aaif-contribution-radar/) · [近两天的 PR](https://riemannchow.github.io/aaif-contribution-radar/?days=2) · [需跟进的 PR](https://riemannchow.github.io/aaif-contribution-radar/?view=pr&status=attention) · [同步记录](https://github.com/RiemannChow/aaif-contribution-radar/actions/workflows/radar.yml) · [公开数据快照](site/data.json)

RiemannChow 的个人开源贡献看板，跟踪 4 组共 53 个项目。原来的 GitHub Pages 地址和项目筛选链接继续有效。

| 分组 | 项目数 | 追踪范围 |
| --- | ---: | --- |
| [AAIF](https://riemannchow.github.io/aaif-contribution-radar/?group=aaif) | 10 | A2A、OpenEnv、OpenSandbox、AGENTS.md、MCP、Goose、Agent Skills、Open Responses、Agent Router、agentgateway |
| [CNCF](https://riemannchow.github.io/aaif-contribution-radar/?group=cncf) | 20 | Kubernetes、Helm、Argo、Prometheus、OpenTelemetry、cert-manager、etcd、containerd、Backstage、Crossplane、Istio、Envoy、Cilium、Harbor、CoreDNS、Jaeger、Flux、KEDA、Vitess、TiKV |
| [Apache](https://riemannchow.github.io/aaif-contribution-radar/?group=apache) | 19 | Superset、Airflow、Kafka、Flink、Doris、Druid、Iceberg、SeaTunnel、DolphinScheduler、[Pulsar](https://riemannchow.github.io/aaif-contribution-radar/?group=apache&project=pulsar)、Spark、Hadoop、Hudi、Paimon、Arrow、Pinot、Dubbo、SkyWalking、RocketMQ |
| [独立项目](https://riemannchow.github.io/aaif-contribution-radar/?group=independent) | 4 | [AgentScope](https://riemannchow.github.io/aaif-contribution-radar/?group=independent&project=agentscope)、[OceanBase](https://riemannchow.github.io/aaif-contribution-radar/?group=independent&project=oceanbase)、[seekdb](https://riemannchow.github.io/aaif-contribution-radar/?group=independent&project=seekdb)、[OceanSeek](https://riemannchow.github.io/aaif-contribution-radar/?group=independent&project=oceanseek) |

点击顶部的分组切换概览、PR、Issue 和动态。左侧项目按组内 PR 数降序排列，零贡献项目也会保留。点击项目名可继续筛选，「全部项目」恢复当前组，「全部」返回跨组视图。小屏幕上使用顶部项目选择器。雷达展示当前范围内 PR 数量最多的四个项目。尚无记录时可以从项目入口查看上游 Issues。

PR 列表默认按 GitHub 的最近更新时间排序，旧 PR 有进展时也会排到前面。列表标题下可切换到[最新创建](https://riemannchow.github.io/aaif-contribution-radar/?sort=created)。每条记录都标明显示的是创建还是更新时间，详情中可查看两项时间。

选择「近 2 天」查看最近 48 小时创建的 PR、Issue 或这段时间发生的动态。在「需跟进」中查看修改请求、冲突、待授权和失败的检查。点击记录查看详情和原始 GitHub 链接。可收藏分组、项目、状态、排序和日期筛选链接。CSV 导出包括当前筛选结果的全部页及项目归属。

列表中的部分记录配有中文摘要，可搜索摘要和原始标题。详情和 CSV 保留 GitHub 原文。新记录或标题发生变化时直接显示最新原文。

## 统计口径

- [项目清单](projects.json) 中 AAIF、CNCF 项目按所列 GitHub 组织追踪主仓库、SDK 和示例等公开仓库。例如，Argo 包含 `argoproj` 下的 Argo CD 和 Workflows。AAIF 组织本身的活动另列，不增加项目覆盖数。
- Apache 下的 19 个项目共用 `apache` 组织，按清单中的完整仓库名匹配。
- 「独立项目」中的 [AgentScope](https://github.com/agentscope-ai) 按组织追踪，包括 AgentScope Java。[OceanBase](https://github.com/oceanbase/oceanbase)、[seekdb](https://github.com/oceanbase/seekdb) 和 [OceanSeek](https://github.com/oceanbase/oceanseek) 各自统计。pyseekdb、seekdb-go、seekdb-js 和 seekdb-bindings 仍归入 seekdb。其他 OceanBase 仓库不计入。
- 个人 fork 的推送不计为上游贡献，已知 PR 的新提交会按 head 变化记录。
- PR、Issue 按作者和创建时间统计。只有 GitHub 返回合并时间才标为已合并。CI 汇总已报告的 checks 和 statuses，审查展示人工反馈。两者都不能替代上游维护者的合并决定。
- 动态包括本人新建的 PR、Issue，相关评论、审查、关闭和合并，以及能够检索到的公开提交与事件。PR 转为待审或转回草稿时，按 GitHub 事件时间记录。机器人评论默认排除。时间以北京时间显示。CI 状态变化按采集程序观察到的时间记录。
- 数据只保留必要的公开元数据和链接，不保存评论正文、完整事件载荷或访问令牌。搜索有索引延迟。[公开事件接口](https://docs.github.com/en/rest/activity/events) 的历史窗口和事件类型有限，短时间内多次更新可能合并成一次。已归档历史不会因搜索暂时漏项而自动清除。

## 同步与部署

[GitHub Actions](.github/workflows/radar.yml) 在 main 分支推送时及每小时第 17、47 分钟计划运行，也可以在 Actions 中选择 **Run workflow**。实际执行可能受排队影响。页面打开时每 5 分钟重新读取已发布的快照。数据有变化或完成每日复查时会提交归档，页面上的同步时间以部署时的实际轮询结果为准。

点击右上角的刷新按钮，当前页面会直接查询 GitHub 公开接口，无需等待下一次部署。以后台快照时间往前一天为起点，按更新时间倒序查询最多 300 条本人创建的 PR 和 Issue，再按项目筛选。新提交、合并和关闭会先更新列表与统计，随后补充最近的公开事件、提交和最多两条 PR 的详情。搜索索引可能有延迟，完整的审查、评论与 CI 记录仍由后台采集。

若公开事件里出现本人新建但搜索还未收录的 PR，页面会向对应仓库核实作者和目标仓库，每次最多补查两条。顶部显示本次发现的新增和更新数量，或「PR 无变化」。点击顶部时间可查看这次变动的 PR 链接、手动查询和后台快照的状态。

手动刷新优先核对当前列表中第一条进行中或草稿 PR 的详情。请求不携带访问令牌，结果只在当前页面生效。遇到限流或网络故障时保留已有记录，自动读取旧快照也不会撤销本页已查询到的新进展。

如果 GitHub Actions 仍在等待维护者批准且尚未创建测试任务，看板会显示「工作流待批准」。即使 DCO 等独立检查已通过，这条 PR 仍在「需跟进」列表里。后台单轮请求额度用完时会保存待查清单，下次先处理新增和有变化的记录，再按顺序补查。

后台通过 GitHub GraphQL 每批核对最多 10 条近期未改动的开放 PR，刷新检查结果和合并冲突。提交、状态或更新时间发生变化时，或查询结果不完整时，改用 REST 逐条核对。两种接口的[请求额度分别计算](https://docs.github.com/en/graphql/overview/rate-limits-and-query-limits-for-the-graphql-api)。浏览器手动刷新继续使用公开 REST 接口。

工作流使用仓库自带的临时 GITHUB_TOKEN。采集任务仅需写入本仓库内容，发布任务使用 Pages 和 OIDC 权限。Pages 来源为 GitHub Actions，仅发布 site 目录。查询按组织和仓库分批执行，CNCF、Apache 各拆为两批。同一批里的记录仍按项目分别统计。单批查询失败会保留原有记录，并在同步详情中提示。作者查询全部失败时保留上一次快照。

## 本地开发

使用 Node.js 24，无第三方运行时依赖。在仓库根目录运行测试并预览已保存的快照。

```sh
node --test tests/*.test.mjs
python3 -m http.server 8000 --directory site --bind 127.0.0.1
```

打开 [本地看板](http://127.0.0.1:8000/)。如需重新采集可运行 `node scripts/sync.mjs --stamp`。未认证的公共 API 额度有限，推荐通过 Actions 执行完整同步。不要把令牌放入 site 或提交到仓库。

<a id="credits"></a>

## 授权与来源

本项目为个人看板，与上述组织和项目无隶属关系。代码采用 [MIT](LICENSE) 许可。标识仅用于识别项目，权利归各自所有者。Instrument Sans 字体附带 [OFL 许可](site/assets/InstrumentSans-OFL.txt)。

- AAIF 及其标志为 Linux Foundation 的注册商标。分组标识来自 [AAIF 官方品牌包](https://aaif.io/brand)，项目图标来自 [AAIF 项目目录](https://aaif.io/projects) 和 [OpenEnv](https://github.com/openenv/OpenEnv/blob/main/docs/pages/favicon.svg)。
- CNCF 及其项目图标来自 [CNCF Artwork](https://github.com/cncf/artwork/tree/61532d8121546117e3383c3c1654a22c9eec49a7)。
- Apache 和独立项目图标来自 [ASF](https://www.apache.org/)、[Superset](https://github.com/apache/superset/blob/master/docs/static/img/favicon.ico)、[Airflow](https://airflow.apache.org/)、[Kafka](https://kafka.apache.org/)、[Flink](https://flink.apache.org/)、[Doris](https://doris.apache.org/)、[Druid](https://druid.apache.org/)、[Iceberg](https://iceberg.apache.org/)、[SeaTunnel](https://seatunnel.apache.org/)、[DolphinScheduler](https://github.com/apache/dolphinscheduler/blob/dev/dolphinscheduler-ui/public/favicon.ico)、[Pulsar](https://pulsar.apache.org/)、[Spark](https://spark.apache.org/)、[Hadoop](https://hadoop.apache.org/)、[Hudi](https://hudi.apache.org/)、[Paimon](https://paimon.apache.org/)、[Arrow](https://arrow.apache.org/)、[Pinot](https://pinot.apache.org/)、[Dubbo](https://dubbo.apache.org/)、[SkyWalking](https://skywalking.apache.org/)、[RocketMQ](https://rocketmq.apache.org/)、[AgentScope](https://agentscope.io/)、[OceanBase](https://www.oceanbase.com/) 和 [seekdb](https://www.seekdb.ai/)。[OceanSeek 文档](https://docs.oceanbase.com/oceanseek)与 OceanBase 官网使用同一图标。
