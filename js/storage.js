/**
 * 数据持久化层 — WorkBuddy 云数据库
 * 所有数据通过 RLS 按当前登录用户自动隔离，无需手动传 owner_id
 */

const Storage = (() => {
  function _genId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  /** 把 { data, error } 信封转成抛错，简化调用 */
  function unwrap(res) {
    if (res && res.error) throw res.error;
    return res ? res.data : null;
  }

  // ========= 模板 CRUD =========
  const templates = {
    async list() {
      const rows = unwrap(await cloud.database.from('templates')
        .select('id,name,description,created_at')
        .order('created_at', { ascending: false })) || [];
      return rows.map(t => ({ id: t.id, name: t.name, desc: t.description, createdAt: t.created_at }));
    },

    async get(id) {
      const data = unwrap(await cloud.database.from('templates').select('*').eq('id', id).maybeSingle());
      if (!data) return null;
      return { id: data.id, name: data.name, desc: data.description, createdAt: data.created_at, data: data.data };
    },

    async create({ name, desc, data }) {
      if (!name || !name.trim()) throw new Error('模板名称不能为空');
      const id = _genId('tpl');
      unwrap(await cloud.database.from('templates').insert({
        id, name: name.trim(), description: (desc || '').trim(), data: data || {}
      }));
      return { id, name: name.trim(), desc: (desc || '').trim(), createdAt: new Date().toISOString(), data: data || {} };
    },

    async update(id, { name, desc, data } = {}) {
      const update = {};
      if (name !== undefined) update.name = name.trim();
      if (desc !== undefined) update.description = desc.trim();
      if (data !== undefined) update.data = data;
      update.updated_at = new Date().toISOString();
      unwrap(await cloud.database.from('templates').update(update).eq('id', id).select());
      return this.get(id);
    },

    async delete(id) {
      unwrap(await cloud.database.from('templates').delete().eq('id', id).select());
    }
  };

  // ========= 项目 CRUD =========
  const projects = {
    async list() {
      const rows = unwrap(await cloud.database.from('projects')
        .select('id,name,created_at,total_amount')
        .order('created_at', { ascending: false })) || [];
      return rows.map(p => ({ id: p.id, name: p.name, createdAt: p.created_at, totalAmount: p.total_amount }));
    },

    async get(id) {
      const data = unwrap(await cloud.database.from('projects').select('*').eq('id', id).maybeSingle());
      if (!data) return null;
      return { id: data.id, name: data.name, createdAt: data.created_at, totalAmount: data.total_amount, data: data.data };
    },

    async save({ id, name, data, totalAmount } = {}) {
      if (id) {
        const existing = unwrap(await cloud.database.from('projects').select('id').eq('id', id).maybeSingle());
        if (existing) {
          const update = { updated_at: new Date().toISOString() };
          if (name !== undefined) update.name = name;
          if (data !== undefined) update.data = data;
          if (totalAmount !== undefined) update.total_amount = totalAmount;
          unwrap(await cloud.database.from('projects').update(update).eq('id', id).select());
          return this.get(id);
        }
      }
      const pid = id || _genId('proj');
      unwrap(await cloud.database.from('projects').insert({
        id: pid, name: name || '未命名项目', data: data || {}, total_amount: totalAmount || 0
      }));
      return { id: pid, name: name || '未命名项目', createdAt: new Date().toISOString(), totalAmount: totalAmount || 0, data: data || {} };
    },

    async delete(id) {
      unwrap(await cloud.database.from('projects').delete().eq('id', id).select());
    }
  };

  return { templates, projects };
})();
