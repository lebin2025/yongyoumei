/**
 * Supabase 云端数据库配置
 */
const SUPABASE_URL = 'https://mudyanoiaskfrangprww.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11ZHlhbm9pYXNrZnJhbmdwcnd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0Njk4MzksImV4cCI6MjA5ODA0NTgzOX0.cQNntCFW9JKlylqHnCZZrhSqVUML69xhAfOCQRlO-ps';

// 脚本加载 / 初始化防护：记录明确原因，避免后续被笼统地报成「网络错误」
let SUPABASE_INIT_ERROR = '';
let db = null;
if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
  SUPABASE_INIT_ERROR = 'Supabase 客户端脚本未加载（CDN 不可达）';
} else {
  try {
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  } catch (e) {
    SUPABASE_INIT_ERROR = 'Supabase 初始化失败：' + (e.message || e);
  }
}
