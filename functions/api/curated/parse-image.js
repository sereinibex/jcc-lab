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
  const model = String(env?.VISION_MODEL || 'qwen3-vl-plus').trim();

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

  const systemPrompt = [
    '你是《金铲铲之战》S19（棱彩音乐盛典 / 强音对决）专业攻略一图流解析助手。',
    '请仔细阅读用户上传的金铲铲攻略一图流图片，提取结构化 JSON 数据。',
    '要求：',
    '1. 只输出严格合法的 JSON 对象，不要附加任何解释或多余文字。',
    '2. 弈子名称必须严格从给定的 S19 标准弈子列表中选择（如有俗称如狗头/男枪/天使/琴女/蚂蚱/月男/武器/蜘蛛/鳄鱼/猫咪/寒冰/VN/EZ/塞纳，必须转换为对应标准全名）。忽略无法确定或不在列表中的召唤物（如提伯斯/魔像/假人）。',
    '3. 如果图中有 4x7 站位棋盘，请尽量识别每个弈子的站位行 row（1=最前排，4=最后排）和列 col（1=最左，7=最右）；看不清棋盘则省略 row/col。',
    '4. 如果图中有主C/主坦装备名称或图标，尽量在对应弈子的 equipNames 中写出中文装备标准名（如 朔极之矛、大天使之杖、海克斯科技枪刃、泰坦的坚决、狂徒铠甲、鬼索的狂暴之刃、无尽之刃、最后的轻语、巨人杀手、离子火花、日炎斗篷、莫雷洛秘典 等）。',
    '5. tier 映射：T0 / T0.5 / S -> "S"，T1 / A -> "A"，T2 / B -> "B"，T3 / C -> "C"，图中未标明则默认 "S"。',
    '6. notes 请将图中的前期过渡、搜牌节奏（几级D牌/追三星）、装备优先级、推荐海克斯符文、站位或变阵提示精炼整理成清晰易读的中文分段文本（不要照抄无关广告、二维码或关注引导语）。',
  ].join('\n');

  const userPrompt = [
    validUnits.length > 0 ? `S19 标准弈子名列表：${validUnits.join('、')}` : '',
    '请识别这张金铲铲 S19 一图流，严格返回如下 JSON 结构：',
    '{',
    '  "name": "阵容名称（简明清晰，如 6护卫烈娜塔）",',
    '  "tier": "S 或 A 或 B 或 C",',
    '  "playstyle": "玩法标签（如 速升8级 / 6级慢D / 7级慢D / 九五运营 / 专属强化）",',
    '  "author": "图中攻略作者或公众号名（无则填 版主推荐）",',
    '  "jccCode": "如果图中印有【阵容码】#...#...则原样提取，没有则留空字符串",',
    '  "units": [',
    '    {',
    '      "name": "标准弈子名",',
    '      "isCarry": true或false,',
    '      "isThreeStar": true或false,',
    '      "equipNames": ["装备中文名1", "装备中文名2"],',
    '      "row": 1到4的整数或null,',
    '      "col": 1到7的整数或null',
    '    }',
    '  ],',
    '  "notes": "精炼中文运营攻略（过渡/节奏/装备/海克斯/站位要点）"',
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
        max_tokens: 1800,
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
  const tier = ['S', 'A', 'B', 'C'].includes(rawTier) ? rawTier : 'S';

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
