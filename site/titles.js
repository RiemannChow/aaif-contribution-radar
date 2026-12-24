// Use a translation only for the matching repository, number and original title.
// New or renamed contributions always display their current GitHub title.
const captions = {
  'argoproj/argo-workflows#18265': [
    'fix: preserve whole days in long workflow durations',
    '修复工作流运行满一周后时长漏算整天的问题'
  ],
  'backstage/backstage#37891': [
    'fix(integration): preserve GitLab subgroups named blob in file URLs',
    '修复 GitLab 子组名为 blob 时的文件路径解析'
  ],
  'helm/helm#33175': [
    'fix(strvals): pass trailing empty paths to the --set-file reader',
    '让 --set-file 正确处理末尾缺失的文件路径'
  ],
  'kubernetes/kubernetes#145336': [
    'client-go: search all inline structs in JSONPath field lookup',
    '修复 JSONPath 漏查多个内嵌结构体字段的问题'
  ],
  'cert-manager/cert-manager#9832': [
    'Resolve paths against the absolute configuration file directory',
    '用配置文件所在目录的绝对路径解析相对引用'
  ],
  'etcd-io/etcd#23201': [
    'etcdctl defrag ignores a positional endpoint and runs against configured endpoints',
    'etcdctl defrag 会忽略误作位置参数的端点地址'
  ],
  'etcd-io/etcd#23202': [
    'etcdctl: reject positional arguments to defrag',
    '拒绝 defrag 的位置参数，避免操作错误的端点'
  ],
  'prometheus/prometheus#21018': [
    'util/strutil: reject invalid Unicode scalar escapes in Unquote',
    '修复 Unquote 静默接受非法 Unicode 转义的问题'
  ],
  'oceanbase/seekdb#2382': [
    'feat(hybrid-search): support per-route weights in RRF fusion',
    '混合检索支持为 RRF 融合的各路结果单独设置权重'
  ],
  'oceanbase/pyseekdb#287': [
    'feat: make the fulltext index optional and allow adding it later',
    '支持按需创建全文索引，也可以稍后添加'
  ],
  'agentscope-ai/agentscope-java#4078': [
    'fix(core): preserve business tool-use/result pairs in structured-output cleanup',
    '清理结构化输出时保留业务工具调用及对应结果'
  ],
  'agentscope-ai/agentscope-java#3927': [
    'feat(harness): scope MCP tools per RuntimeContext and manage them at runtime',
    '按运行上下文隔离 MCP 工具并支持运行时管理'
  ],
  'agentscope-ai/agentscope-java#3926': [
    'perf(core): parse session event payloads only when a reader consumes them',
    '按需解析会话事件，避免读取前的额外开销'
  ],
  'opensandbox-group/opensandbox#4120': [
    'fix(cli): keep command log pages without a tail cursor',
    '修复命令日志缺少下一页位置时丢失末页内容的问题'
  ],
  'openresponses/openresponses#103': [
    '[openresponses] Report SSE event names that disagree with the payload type',
    '检测 SSE 事件名与正文类型不一致的问题'
  ],
  'aaif-goose/vscode-goose#89': [
    'fix: keep the active Goose chat local to its VS Code workspace',
    '按 VS Code 工作区保存当前 Goose 会话，避免跨窗口串线'
  ],
  'openenv/openenv#1944': [
    'fix(envs): use environment build contexts in five Docker workflows',
    '修正 5 个环境的 Docker 构建目录'
  ],
  'theagentrouter/agent-router#3357': [
    'fix(translator): preserve Mistral context truncation in Messages and Responses',
    '修复 Mistral 上下文截断被标为正常完成的问题'
  ],
  'openresponses/openresponses#102': [
    '[openresponses] Preserve HTTP error bodies when streaming cannot start',
    '在流式响应开始前保留服务端返回的 HTTP 错误详情'
  ],
  'modelcontextprotocol/registry#2055': [
    'fix(publisher): normalize GitHub SSH and shorthand package repositories',
    '支持从 npm 包的 SSH 地址和简写中识别 GitHub 仓库'
  ],
  'modelcontextprotocol/registry#2054': [
    'fix(publisher): reject ambiguous validate arguments before reading a file',
    '校验发布工具参数，避免误读其他文件'
  ],
  'aaif-goose/vscode-goose#88': [
    'fix(context): exclude unselected lines from editor attachments',
    '修复在编辑器中附加选区时多带下一行的问题'
  ],
  'aaif-goose/vscode-goose#87': [
    'fix(acp): preserve UTF-8 across stdout chunk boundaries',
    '修复 Goose 分段读取消息时出现的中文和表情乱码'
  ],
  'modelcontextprotocol/registry#2052': [
    'fix(validators): decode JSON Pointer tokens in schema error paths',
    '修复元数据校验错误中的转义字段路径'
  ],
  'modelcontextprotocol/registry#2051': [
    'fix(publisher): read the PyPI identifier from project metadata',
    '从 pyproject.toml 正确读取 PyPI 包名'
  ],
  'theagentrouter/agent-router#3350': [
    'test: use loopback URLs for local HTTP fixtures',
    '避免本地测试请求误发到系统代理'
  ],
  'theagentrouter/agent-router#3349': [
    'fix(translator): match the Bedrock embedding error media type exactly',
    '准确识别 Bedrock 向量请求的 JSON 错误响应'
  ],
  'openresponses/openresponses#101': [
    '[openresponses] Reject invalid compliance CLI arguments before running tests',
    '修复合规测试参数写错后仍运行全部用例的问题'
  ],
  'theagentrouter/agent-router#3348': [
    'fix(translator): apply Vertex Predict titles after task overrides',
    '根据最终任务类型传递 Vertex 向量请求的文档标题'
  ],
  'agentskills/agentskills#735': [
    'docs: keep duplicate client logos out of keyboard navigation',
    '修复首页轮播重复聚焦并支持减少动态效果'
  ],
  'openresponses/openresponses#100': [
    '[openresponses] Keep documentation links in llms.txt when a page fetch fails',
    '页面获取失败时保留 llms.txt 中的文档链接'
  ],
  'openresponses/openresponses#99': [
    '[openresponses] Reject boolean and numeric changes to dated OpenAPI releases',
    '阻止布尔值与数字混淆导致的错误归档校验'
  ],
  'agentskills/agentskills#734': [
    'docs: isolate the no-skill baseline from automatic discovery',
    '避免无技能评测自动加载待测技能'
  ],
  'a2aproject/a2a-samples#827': [
    'fix(cli): send push notifications through the SDK message configuration',
    '通过 SDK 消息配置发送推送通知'
  ],
  'a2aproject/a2a-samples#826': [
    'fix(cli): propagate send failures and follow-up exits to the Python host',
    '修复 Python CLI 请求失败后仍继续执行的问题'
  ],
  'openenv/openenv#1938': [
    'fix(containers): bound Docker health checks by the remaining wait time',
    '让 Docker 健康检查遵守剩余等待时间'
  ],
  'opensandbox-group/opensandbox#4105': [
    'fix(cli): read multiline metrics events in sandbox watch',
    '支持 sandbox watch 读取多行指标事件'
  ],
  'opensandbox-group/opensandbox#4104': [
    'fix(cli): preserve escape sequences in redirected raw text',
    '在重定向的原始文本中保留转义序列'
  ],
  'opensandbox-group/opensandbox#4103': [
    'test(cli): account for macOS PENDIN after restoring a PTY',
    '兼容 macOS 还原终端后的 PENDIN 标志'
  ],
  'openenv/openenv#1935': [
    'fix(harness): finish cleanup after a denied process group probe',
    '进程组探测被拒绝后继续清理资源'
  ],
  'openenv/openenv#1934': [
    'fix(harness): require finite positive startup and session timeouts',
    '校验启动与会话超时必须是有限正数'
  ],
  'agentsmd/agents.md#276': [
    'fix: offer selectable Markdown when clipboard access fails',
    '剪贴板访问失败时提供可选中的 Markdown'
  ],
  'a2aproject/a2a-js#909': [
    'fix(server): sort in-memory task pages by instant',
    '按实际时间排序内存任务列表，修复分页顺序'
  ],
  'a2aproject/a2a-js#908': [
    '[Bug]: InMemoryTaskStore can put older updates on the first page',
    '内存任务列表的第一页可能显示更早的更新'
  ],
  'agentsmd/agents.md#274': [
    'fix: keep supported agent links reachable by keyboard and with reduced motion',
    '让键盘和减少动态效果模式下的链接都可访问'
  ],
  'openenv/openenv#1928': [
    'fix(client): append the WebSocket route before the URL query',
    '在查询参数之前插入 WebSocket 路径'
  ],
  'a2aproject/a2a-samples#823': [
    'fix(dice): check odd divisors in both Python dice agents',
    '修正两个 Python 骰子智能体的素数判定'
  ],
  'a2aproject/a2a-samples#822': [
    'fix(js): mount agent card and JSON-RPC middleware in the Express samples',
    '在 Express 示例中挂载智能体名片和 JSON-RPC 中间件'
  ],
  'a2aproject/a2a-samples#821': [
    'fix(js): keep task and context IDs from streamed status updates',
    '保留流式状态更新中的任务和上下文 ID'
  ],
  'a2aproject/a2a#2706': [
    'docs: put SDK installation before feature cards on the homepage',
    '在首页功能卡片前展示 SDK 安装步骤'
  ],
  'openenv/openenv#1926': [
    'fix(rubrics): reject invalid weights and checkpoint discounts',
    '拒绝无效的评分权重与检查点折扣'
  ],
  'openenv/openenv#1923': [
    'fix(maze_env): apply the revisit penalty on the first return to start',
    '首次返回迷宫起点时应用重复访问惩罚'
  ],
  'a2aproject/a2a#2702': [
    'docs: illustrate how A2A clients handle Message and Task responses',
    '补充 A2A 客户端处理 Message 和 Task 的示例'
  ],
  'openenv/openenv#1915': [
    'fix(finqa_env): preserve percent signs inside LaTeX text',
    '保留 LaTeX 文本内的百分号'
  ]
};
export function displayTitle(item) {
  const pair = captions[item.id];
  return pair && pair[0] === item.title ? pair[1] : item.title;
}
