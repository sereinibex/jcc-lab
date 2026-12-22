import { corsPreflight, jsonResponse, verifyAdmin } from './_shared.js';

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function extractJsonObject(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return null;
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : s;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function onRequestOptions() {
  return corsPreflight();
}

export async function onRequestPost({ request, env }) {
  const auth = await verifyAdmin(request, env);
  if (!auth.ok) {
    return jsonResponse({ ok: false, error: auth.error }, auth.status);
  }

  const apiKey = String(env?.VISION_API_KEY || '').trim();
  const apiBase = String(env?.VISION_API_BASE || '').trim().replace(/\/+$/, '');
  const rawModel = String(env?.VISION_MODEL || '').trim();
  const model = !rawModel || rawModel === 'qwen3-vl-plus' ? 'qwen3.8-max' : rawModel;

  if (!apiKey || !apiBase) {
    return jsonResponse({ ok: false, error: '服务端未配置识图模型密钥' }, 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ ok: false, error: '请求格式错误（需 JSON）' }, 400);
  }

  let imageDataUrl = '';
  const imageId = String(body?.imageId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (imageId && env?.JCC_CURATED_KV) {
    const { value, metadata } = await env.JCC_CURATED_KV.getWithMetadata(`img:${imageId}`, {
      type: 'arrayBuffer',
    });
    if (!value) {
      return jsonResponse({ ok: false, error: '未找到已上传的一图流图片，请重新上传' }, 404);
    }
    const contentType =
      metadata && typeof metadata.contentType === 'string' ? metadata.contentType : 'image/webp';
    imageDataUrl = `data:${contentType};base64,${arrayBufferToBase64(value)}`;
  } else if (typeof body?.dataUrl === 'string' && body.dataUrl.startsWith('data:image/')) {
    imageDataUrl = body.dataUrl;
  } else {
    return jsonResponse({ ok: false, error: '请先上传一图流图片再识别' }, 400);
  }

  const validUnits = Array.isArray(body?.validUnits)
    ? body.validUnits.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 120)
    : [];
  const validEquips = Array.isArray(body?.validEquips)
    ? body.validEquips.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 120)
    : [];

  const systemPrompt = [
    '你是《金铲铲之战》S19（棱彩音乐盛典 / 强音对决）专业攻略一图流解析专家。',
    '请仔细阅读用户上传的金铲铲攻略一图流图片，精准提取结构化 JSON 数据。',
    '要求：',
    '1. 只输出严格合法的 JSON 对象，不要附加任何解释或多余文字。',
    '2. 弈子名称必须严格从给定的 S19 标准弈子列表中选择（如有俗称如狗头/铁男/死歌/女枪/龙女/豹女/男枪/天使/琴女/蚂蚱/月男/武器/蜘蛛/鳄鱼/猫咪/寒冰/VN/EZ/塞纳/卡牌/蒙多/努努，必须转换为对应标准全名）。注意：在 S19 中【提伯斯】是 3 费可解锁独立弈子，必须保留；只忽略假人/魔像/乐器等非弈子召唤物。',
    '3. 如果图中有 4x7 六边形站位棋盘，请仔细核对每个英雄所在行 row（1=最前排靠近敌方，4=最后排底排）和列 col（1=最左列，7=最右列），不要把同一个英雄重复填两次；看不清棋盘则省略 row/col。',
    '4. 识别图中每个核心弈子（主C/副C/主坦）佩戴的最多 3 件装备，equipNames 必须严格优先使用给定的 S19 标准装备名（含转职纹章、普通成装、奥恩神器）；主C/副C 标 isCarry: true，需要追三星的弈子标 isThreeStar: true。',
    '5. tier 映射：S+ / T0 -> "S+"，S / T0.5 -> "S"，A / T1 -> "A"，B / T2 -> "B"，C / T3 -> "C"，图中未标明则默认 "S"。',
    '6. notes 请按清晰分段整理出完整实用的中文攻略（【开局与定阵】【关键解锁节点】【核心出装与替换】【阶段过渡与人口节奏】【实战站位要点】），剔除无关广告、二维码或关注引导语。',
  ].join('\n');

  const userPrompt = [
    validUnits.length > 0 ? `S19 标准弈子名列表：${validUnits.join('、')}` : '',
    validEquips.length > 0 ? `S19 标准装备名列表：${validEquips.join('、')}` : '',
    '请识别这张金铲铲 S19 一图流，严格返回如下 JSON 结构：',
    '{',
    '  "name": "阵容名称（简明清晰，如 离子火花九五 / 七五杀摇滚）",',
    '  "tier": "S+ 或 S 或 A 或 B 或 C",',
    '  "playstyle": "玩法标签（如 速9运营 / 速升8级 / 6级慢D / 7级慢D / 追三星）",',
    '  "author": "图中攻略作者或公众号名（无则填 版主推荐）",',
    '  "jccCode": "如果图中印有【阵容码】#...#...则原样提取，没有则留空字符串",',
    '  "units": [',
    '    {',
    '      "name": "标准弈子名",',
    '      "isCarry": true或false,',
    '      "isThreeStar": true或false,',
    '      "equipNames": ["装备标准中文名1", "装备标准中文名2", "装备标准中文名3"],',
    '      "row": 1到4的整数或null,',
    '      "col": 1到7的整数或null',
    '    }',
    '  ],',
    '  "notes": "分段精炼中文运营攻略（开局/解锁/出装/过渡节奏/站位要点）"',
    '}',
  ]
    .filter(Boolean)
    .join('\n');

  let aiRes;
  try {
    aiRes = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 2800,
        enable_thinking: false,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: imageDataUrl } },
              { type: 'text', text: userPrompt },
            ],
          },
        ],
      }),
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, error: `识图接口请求失败：${err instanceof Error ? err.message : String(err)}` },
      502
    );
  }

  let aiJson;
  try {
    aiJson = await aiRes.json();
  } catch {
    return jsonResponse({ ok: false, error: `识图接口返回异常（HTTP ${aiRes.status}）` }, 502);
  }

  if (!aiRes.ok) {
    const errMsg = aiJson?.error?.message || `HTTP ${aiRes.status}`;
    return jsonResponse({ ok: false, error: `识图模型报错：${errMsg}` }, 502);
  }

  const content = aiJson?.choices?.[0]?.message?.content || '';
  const parsed = extractJsonObject(content);
  if (!parsed || typeof parsed !== 'object') {
    return jsonResponse(
      { ok: false, error: 'AI 未返回有效结构化结果，请重试或手动填写' },
      502
    );
  }

  const rawTier = String(parsed.tier || 'S').trim().toUpperCase();
  const tier = ['S+', 'S', 'A', 'B', 'C'].includes(rawTier) ? rawTier : 'S';

  const units = [];
  if (Array.isArray(parsed.units)) {
    for (const u of parsed.units.slice(0, 14)) {
      const name = String(u?.name || '').trim();
      if (!name) continue;
      const row = Number(u?.row);
      const col = Number(u?.col);
      const pos =
        Number.isInteger(row) && row >= 1 && row <= 4 && Number.isInteger(col) && col >= 1 && col <= 7
          ? (row - 1) * 7 + (col - 1)
          : undefined;
      const equipNames = Array.isArray(u?.equipNames)
        ? u.equipNames.map((e) => String(e || '').trim()).filter(Boolean).slice(0, 3)
        : [];
      units.push({
        name,
        ...(u?.isCarry ? { isCarry: true } : {}),
        ...(u?.isThreeStar ? { isThreeStar: true } : {}),
        ...(equipNames.length ? { equipNames } : {}),
        ...(pos != null ? { pos } : {}),
      });
    }
  }

  return jsonResponse({
    ok: true,
    model,
    usage: aiJson?.usage || undefined,
    result: {
      name: String(parsed.name || '').trim().slice(0, 60),
      tier,
      playstyle: String(parsed.playstyle || '').trim().slice(0, 24),
      author: String(parsed.author || '').trim().slice(0, 30) || '版主推荐',
      jccCode: String(parsed.jccCode || '').trim().slice(0, 400),
      notes: String(parsed.notes || '').trim().slice(0, 4000),
      units,
    },
  });
}
