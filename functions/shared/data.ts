export interface MockDocument {
  id: string
  name: string
  content: string
  chunk_count: number
  created_at: string
}

export interface MockChunk {
  id: string
  document_id: string
  document_name: string
  content: string
}

export interface MockGapQuestion {
  id: string
  question: string
  asked_at: string
  resolved: boolean
  resolved_at?: string
  topic?: string
}

export interface MockStats {
  document_count: number
  chunk_count: number
  conversation_count: number
  gap_count: number
  gap_resolved_count: number
}

export const mockDocuments: MockDocument[] = [
  {
    id: 'doc-1', name: '员工手册 2024.pdf',
    content: `公司工作时间为周一至周五 9:00-18:00，午休 12:00-13:00。弹性工作制：核心时段 10:00-16:00 必须在岗，其余时间可自由安排。
试用期为 3 个月，转正后享受五险一金（养老、医疗、失业、工伤、生育保险 + 住房公积金）。
年假政策：入职第一年 5 天，每满一年增加 1 天，最多 15 天。年假在当年 12 月 31 日前使用，不可跨年结转。
病假：持医院证明报销 60% 工资，连续病假超过 3 天需提供三甲医院证明。
团队协作：每周三 10:00 召开全员组会，同步各线进展；组会时长控制在 60 分钟以内。
婚假 3 天，产假女员工 128 天，陪产假男员工 15 天，哺乳假每天 1 小时直至孩子满 1 周岁。
员工福利：商业医疗补充险（住院报销最高 100 万/年）、年度体检、节日礼品（春节/中秋/生日）、每月下午茶 200 元补贴。
绩效考核：季度 OKR + 年度绩效，分 S/A/B/C/D 五档，S 和 A 享受年终奖加成。`,
    chunk_count: 4, created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: 'doc-2', name: '报销与财务流程.docx',
    content: `费用报销须在费用发生后 30 个自然日内提交，逾期不予受理。
审批权限：500 元以下直属 Leader 审批；500–5000 元部门总监审批；5000–20000 元 VP 审批；20000 元以上 CFO 审批。
报销流程：登录内网 OA 系统 → 新建报销单 → 上传发票扫描件（需清晰可辨）→ 提交审批 → 财务每周五统一打款。
差旅标准：经济舱国内航班，高铁二等座；住宿北京/上海/深圳不超过 500 元/晚，其他城市不超过 300 元/晚；餐饮每天不超过 150 元。
备用金申请：项目负责人可申请备用金，须在项目结束后 7 天内报销冲账，超期将从工资中扣除。
发票要求：必须为增值税专用发票或普通发票，收据不予报销。公司名称须填写正确全称。`,
    chunk_count: 3, created_at: '2024-02-01T10:00:00Z',
  },
  {
    id: 'doc-3', name: '入职须知与 IT 配置.pdf',
    content: `团队协作：每周四 10:00 召开部门组会，各小组同步交付风险与阻塞点。
入职第一天材料：身份证原件、最高学历证书原件、离职证明原件（应届生除外）、1 寸白底照片 2 张、银行卡复印件。
工位分配：HR 在入职前一天发送工位号，请直接前往就坐。IT 设备在前台领取，须填写资产登记表并签字。
账号开通：企业微信在入职当天 9:00 由 HR 拉入；邮箱账号由 IT 在入职后 2 小时内发至个人邮箱；VPN 账号需提交 IT 工单申请，1-2 个工作日完成。
午餐补贴：每月 300 元随工资发放，无需报销。公司 2 楼有员工餐厅，工作日提供午餐，价格 15–25 元/人。
停车：地下停车场需凭工牌申请停车卡，月费 200 元从工资代扣。公共交通补贴每月 100 元。
紧急联系：IT 问题拨打 8888；HR 问题发企业微信 @HR助手；行政问题联系前台 8000。`,
    chunk_count: 3, created_at: '2024-03-01T10:00:00Z',
  },
  {
    id: 'doc-4', name: '绩效与晋升制度.pdf',
    content: `绩效考核周期：季度 OKR 对齐（每季末最后一周），年度绩效评定（12 月）。
评级标准：S（超出预期，前 10%）、A（达成预期，30%）、B（基本达成，40%）、C（部分达成，15%）、D（未达成，5%）。
年终奖：基准为 1–3 个月月薪，S 级 ×1.5，A 级 ×1.2，B 级 ×1.0，C 级 ×0.5，D 级无年终奖。
晋升通道：技术线（P4→P5→P6→P7→P8）、管理线（TL→M1→M2→M3）。晋升窗口每年 4 月和 10 月，需 Leader 提名 + 答辩委员会评审。
调薪：晋升调薪 15–30%，年度优秀员工（A 及以上）调薪 5–15%，B 及以下不调薪。
试用期转正：由直属 Leader 提交转正申请，HR 安排转正面谈，转正后薪资不变。`,
    chunk_count: 3, created_at: '2024-04-01T10:00:00Z',
  },
]

export const mockChunks: MockChunk[] = mockDocuments.flatMap((doc) => {
  const size = 400, overlap = 80
  const chunks: MockChunk[] = []
  let start = 0, idx = 0
  while (start < doc.content.length) {
    const end = Math.min(start + size, doc.content.length)
    chunks.push({ id: `${doc.id}-chunk-${idx}`, document_id: doc.id, document_name: doc.name, content: doc.content.slice(start, end) })
    if (end === doc.content.length) break
    start += size - overlap; idx++
  }
  return chunks
})

export const mockGapQuestions: MockGapQuestion[] = [
  { id: 'gap-1', question: '公司有没有健身房或运动福利？', asked_at: '2024-11-10T14:00:00Z', resolved: false, topic: '薪资与福利' },
  { id: 'gap-2', question: '远程办公的申请流程是什么？', asked_at: '2024-11-11T09:30:00Z', resolved: false, topic: '工作时间与考勤' },
  { id: 'gap-3', question: '股票期权或 RSU 的归属规则是什么？', asked_at: '2024-11-12T16:00:00Z', resolved: false, topic: '薪资与福利' },
  { id: 'gap-4', question: '员工推荐奖金是多少？', asked_at: '2024-11-13T10:00:00Z', resolved: true, resolved_at: '2024-11-14T09:00:00Z', topic: '薪资与福利' },
  { id: 'gap-5', question: '实习生转正的流程和标准？', asked_at: '2024-11-14T15:00:00Z', resolved: false, topic: '绩效与晋升' },
  { id: 'gap-6', question: '午餐补贴和餐厅的使用方式？', asked_at: '2024-11-14T17:00:00Z', resolved: true, resolved_at: '2024-11-15T10:00:00Z', topic: '入职手续' },
  { id: 'gap-7', question: '公司有没有心理健康支持或 EAP？', asked_at: '2024-11-15T10:00:00Z', resolved: false, topic: '薪资与福利' },
  { id: 'gap-8', question: '跨部门调岗的申请流程？', asked_at: '2024-11-15T14:00:00Z', resolved: false, topic: '绩效与晋升' },
]

export const mockStats: MockStats = {
  document_count: mockDocuments.length,
  chunk_count: mockChunks.length,
  conversation_count: 87,
  gap_count: mockGapQuestions.filter((g) => !g.resolved).length,
  gap_resolved_count: mockGapQuestions.filter((g) => g.resolved).length,
}

export const mockDailyActivity = [
  { date: '11-03', questions: 3,  gaps: 1, resolved: 0 },
  { date: '11-04', questions: 7,  gaps: 2, resolved: 1 },
  { date: '11-05', questions: 5,  gaps: 1, resolved: 0 },
  { date: '11-06', questions: 12, gaps: 3, resolved: 2 },
  { date: '11-07', questions: 9,  gaps: 2, resolved: 1 },
  { date: '11-08', questions: 4,  gaps: 0, resolved: 0 },
  { date: '11-09', questions: 2,  gaps: 0, resolved: 0 },
  { date: '11-10', questions: 15, gaps: 4, resolved: 1 },
  { date: '11-11', questions: 18, gaps: 3, resolved: 2 },
  { date: '11-12', questions: 11, gaps: 2, resolved: 3 },
  { date: '11-13', questions: 8,  gaps: 1, resolved: 1 },
  { date: '11-14', questions: 14, gaps: 2, resolved: 2 },
  { date: '11-15', questions: 20, gaps: 3, resolved: 1 },
  { date: '11-16', questions: 6,  gaps: 1, resolved: 0 },
]

export const mockTopicFrequency = [
  { topic: '入职手续',     count: 24, icon: '🏢' },
  { topic: 'IT 设备与系统', count: 19, icon: '💻' },
  { topic: '薪资与福利',   count: 18, icon: '💰' },
  { topic: '报销与财务',   count: 14, icon: '🧾' },
  { topic: '假期制度',     count: 12, icon: '🏖️' },
  { topic: '绩效与晋升',   count: 8,  icon: '📈' },
  { topic: '工作时间',     count: 7,  icon: '🕘' },
  { topic: '团队文化',     count: 5,  icon: '🤝' },
]

export const SUGGESTED_QUESTIONS = [
  '组会多久一次？',
  '年假怎么申请？有多少天？',
  '报销需要多少天审批完成？',
  '入职第一天需要带哪些材料？',
  '试用期多久？转正流程是什么？',
  '午餐补贴怎么发放？',
  '服务器怎么配远程开发？',
]
