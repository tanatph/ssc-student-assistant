/* โปรไฟล์ของฉัน (#/profile): รูปโปรไฟล์ + ชื่อเล่น — แสดงในห้องแชทและตารางเวร */
(function () {
  const U = window.UI;
  const S = window.Store;

  /* ตัวครอปรูปโปรไฟล์: ลากเพื่อเลื่อน · ถ่างนิ้ว/ล้อเมาส์/แถบเลื่อนเพื่อซูม · หมุน 90°
     ผลลัพธ์ = สี่เหลี่ยมจัตุรัส 192px (แสดงเป็นวงกลม) บีบอัด JPEG ไม่เกินเพดานของ server (24,000 ตัวอักษร) */
  const OUT = 192, LIMIT = 23500;
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('เลือกไฟล์รูปภาพเท่านั้น'));
      if (file.size > 15 * 1024 * 1024) return reject(new Error('ไฟล์ใหญ่เกิน 15 MB'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        // ย่อภาพใหญ่ครั้งเดียว ให้ลาก/ซูมลื่นบนมือถือ
        const r = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('อ่านไฟล์รูปไม่สำเร็จ')); };
      img.src = url;
    });
  }
  function cropper(src) {
    return new Promise((resolve) => {
      const back = U.modal(`<div class="crop">
        <div class="flex between mb-2"><b>ปรับรูปโปรไฟล์</b><button type="button" class="btn btn-ghost btn-icon btn-sm" data-x aria-label="ปิด">${U.icon('x')}</button></div>
        <div class="crop-stage" id="cropStage"><canvas></canvas><div class="crop-ring"></div></div>
        <p class="small muted crop-hint">ลากเพื่อเลื่อนรูป · ถ่างนิ้วหรือเลื่อนแถบด้านล่างเพื่อซูม</p>
        <div class="crop-zoom"><span>${U.icon('image')}</span><input type="range" id="cropZoom" min="1" max="4" step="0.01" value="1" aria-label="ซูม"><span class="big">${U.icon('image')}</span></div>
        <div class="crop-prev"><span class="muted small">ตัวอย่าง</span><canvas id="cropP1" width="96" height="96"></canvas><canvas id="cropP2" width="34" height="34"></canvas></div>
        <div class="flex mt-2 crop-act"><button type="button" class="btn btn-ghost" id="cropRot">↻ หมุน</button><button type="button" class="btn btn-ghost" id="cropReset">รีเซ็ต</button><button type="button" class="btn" id="cropOk">${U.icon('check')} ใช้รูปนี้</button></div>
      </div>`);
      const stage = back.querySelector('#cropStage'), cv = stage.querySelector('canvas'), zoom = back.querySelector('#cropZoom');
      const st = { z: 1, x: 0, y: 0, rot: 0 };
      let size = 280;
      const dims = () => st.rot % 180 ? [src.height, src.width] : [src.width, src.height];
      const base = () => { const [w, h] = dims(); return size / Math.min(w, h); };   // สเกลต่ำสุดที่รูปเต็มกรอบ
      const clamp = () => {
        const [w, h] = dims(), k = base() * st.z;
        const mx = Math.max(0, (w * k - size) / 2), my = Math.max(0, (h * k - size) / 2);
        st.x = Math.max(-mx, Math.min(mx, st.x)); st.y = Math.max(-my, Math.min(my, st.y));
      };
      const paint = (ctx, px) => {   // วาดพื้นที่ครอปลงกรอบขนาด px
        const f = px / size, k = base() * st.z * f;
        ctx.save(); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, px, px);
        ctx.translate(px / 2 + st.x * f, px / 2 + st.y * f); ctx.rotate(st.rot * Math.PI / 180); ctx.scale(k, k);
        ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, -src.width / 2, -src.height / 2); ctx.restore();
      };
      const draw = () => {
        clamp();
        const dpr = Math.min(2, window.devicePixelRatio || 1), ctx = cv.getContext('2d');
        if (cv.width !== Math.round(size * dpr)) { cv.width = cv.height = Math.round(size * dpr); }
        paint(ctx, cv.width);
        ['#cropP1', '#cropP2'].forEach(id => { const c = back.querySelector(id); paint(c.getContext('2d'), c.width); });
        zoom.value = st.z;
      };
      const fit = () => { size = stage.clientWidth || 280; draw(); };
      const setZoom = (z, cx = 0, cy = 0) => {   // ซูมรอบจุด (cx, cy) เทียบกับกลางกรอบ
        z = Math.max(1, Math.min(4, z)); const r = z / st.z;
        st.x = cx - (cx - st.x) * r; st.y = cy - (cy - st.y) * r; st.z = z; draw();
      };
      // ลาก / ถ่างนิ้ว
      const pts = new Map(); let last = null;
      const rel = (e) => { const b = stage.getBoundingClientRect(); return [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]; };
      const pinch = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; };
      stage.addEventListener('pointerdown', (e) => { try { stage.setPointerCapture(e.pointerId); } catch (err) {} pts.set(e.pointerId, rel(e)); last = pts.size === 2 ? pinch() : null; });
      stage.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId), now = rel(e); pts.set(e.pointerId, now);
        if (pts.size === 1) { st.x += now[0] - prev[0]; st.y += now[1] - prev[1]; draw(); }
        else if (pts.size === 2 && last) { const p = pinch(); st.x += p.c[0] - last.c[0]; st.y += p.c[1] - last.c[1]; setZoom(st.z * p.d / last.d, p.c[0], p.c[1]); last = p; }
      });
      const up = (e) => { pts.delete(e.pointerId); last = pts.size === 2 ? pinch() : null; };
      stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
      stage.addEventListener('wheel', (e) => { e.preventDefault(); const [cx, cy] = rel(e); setZoom(st.z * Math.exp(-e.deltaY / 400), cx, cy); }, { passive: false });
      zoom.oninput = () => setZoom(+zoom.value);
      back.querySelector('#cropRot').onclick = () => { st.rot = (st.rot + 90) % 360; st.x = st.y = 0; draw(); };
      back.querySelector('#cropReset').onclick = () => { Object.assign(st, { z: 1, x: 0, y: 0, rot: 0 }); draw(); };
      const done = (v) => { window.removeEventListener('resize', fit); back.remove(); resolve(v); };
      back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-x]')) { e.stopPropagation(); done(null); } }, true);
      back.querySelector('#cropOk').onclick = () => {
        const c = document.createElement('canvas'); c.width = c.height = OUT; paint(c.getContext('2d'), OUT);
        let q = 0.88, out = c.toDataURL('image/jpeg', q);
        while (out.length > LIMIT && q > 0.35) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
        if (out.length > LIMIT) { const s2 = document.createElement('canvas'); s2.width = s2.height = 128; s2.getContext('2d').drawImage(c, 0, 0, 128, 128); out = s2.toDataURL('image/jpeg', 0.7); }
        done(out);
      };
      window.addEventListener('resize', fit);
      requestAnimationFrame(fit);
    });
  }

  function view() {
    const u = S.currentUser();
    if (!u) { location.hash = '#/login'; return; }
    const app = S.appOfUser(u.id);
    const full = u.role === 'admin' ? (u.name || u.email) : (app?.profile.fullName || u.email);
    const sub = u.role === 'admin' ? (u.title || 'เจ้าหน้าที่') : S.isStaff(u) ? 'นิสิตช่วยงาน ฝ่าย' + U.posById(S.posOfUser(u.id)).th : 'ผู้สมัคร';
    U.app.innerHTML = `
      <section class="section" style="padding-top:28px"><div class="container" style="max-width:720px">
        <div class="eyebrow">${U.chev()} Profile</div><h2>โปรไฟล์ของฉัน</h2>
        <div class="card card-shadow">
          <div class="pf-top">
            <div class="pf-av">${U.avatar(u.id, 120)}
              <label class="btn btn-sm pf-cam" title="เปลี่ยนรูป">${U.icon('image')}<input type="file" id="pfFile" accept="image/*" hidden></label></div>
            <div><h3 class="mb-0">${U.esc(full)}</h3><span class="muted">${U.esc(sub)}</span><br><span class="small muted">${U.esc(u.email)}</span>
              ${u.avatar ? `<div class="mt-1"><button class="btn btn-ghost btn-sm" id="pfDel">${U.icon('trash')} ลบรูปโปรไฟล์</button></div>` : ''}</div>
          </div>
          <form id="pfForm" class="mt-3">
            <div class="field"><label for="pfNick">ชื่อเล่น</label><input class="input" id="pfNick" maxlength="20" value="${U.esc(u.nickname || '')}" placeholder="เช่น บีม, ฟ้า, ต้น">
              <span class="hint">แสดงในห้องแชทและตารางเวรแทนชื่อจริง${u.role === 'admin' ? ' (แสดงเป็น “พี่ + ชื่อเล่น”)' : ''} · เว้นว่าง = ใช้ชื่อจริง</span></div>
            <button class="btn">${U.icon('check')} บันทึก</button>
          </form>
          <a class="btn btn-ghost btn-sm mt-2" href="#/password">${U.icon('lock')} เปลี่ยนรหัสผ่าน</a>
        </div>
        <div class="card mt-2"><h3>ตัวอย่างการแสดงผล</h3>
          <div class="pf-preview">
            <div class="msg" style="animation:none">${U.avatar(u.id, 34)}<div class="msg-col"><span class="who">${U.esc(S.chatName(u.id))}</span><div class="msg-row"><div class="bubble">สวัสดีครับ/ค่ะ 👋</div></div></div></div>
            ${S.isStaff(u) ? `<span class="rc-chip pf-chip">${U.locIcon(Object.keys(S.work.staffing[S.posOfUser(u.id)] || {})[0])}${U.avatar(u.id, 16, 'av-xs')}<span class="nm">${U.esc(S.chatName(u.id))}</span></span>` : ''}
          </div>
          <p class="small muted mt-1 mb-0">${U.icon('shield')} รูปโปรไฟล์และชื่อเล่นเห็นได้โดยสมาชิกในห้องแชทเดียวกันและเจ้าหน้าที่ — ใช้รูปที่เหมาะสม</p>
        </div>
      </div></section>`;
    const save = (patch, msg) => { try { S.updateMyProfile(patch); U.toast(msg); U.renderChrome('/profile'); view(); } catch (e) { U.toast(e.message, true); } };
    U.$('#pfFile').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      e.target.value = '';   // เลือกไฟล์เดิมซ้ำได้
      try { const out = await cropper(await loadImage(f)); if (out) save({ avatar: out }, 'อัปเดตรูปโปรไฟล์แล้ว'); } catch (err) { U.toast(err.message, true); }
    };
    U.$('#pfDel') && (U.$('#pfDel').onclick = () => { if (confirm('ลบรูปโปรไฟล์?')) save({ avatar: null }, 'ลบรูปโปรไฟล์แล้ว'); });
    U.$('#pfForm').onsubmit = (e) => { e.preventDefault(); save({ nickname: U.$('#pfNick').value }, 'บันทึกชื่อเล่นแล้ว'); };
  }

  /* ตั้ง/เปลี่ยนรหัสผ่าน (#/password) — บัญชีที่นำเข้าด้วยรหัสผ่านเริ่มต้นถูกพามาที่นี่ทันทีหลังเข้าระบบครั้งแรก */
  function passwordView() {
    const u = S.currentUser();
    if (!u) { location.hash = '#/login'; return; }
    const forced = !!u.mustChangePassword;
    U.app.innerHTML = `
      <div class="auth-wrap"><div class="card card-shadow auth-card">
        <div class="eyebrow">${U.chev()} Password</div>
        <h2>${forced ? 'ตั้งรหัสผ่านใหม่' : 'เปลี่ยนรหัสผ่าน'}</h2>
        ${forced ? `<div class="notice tone-warn mb-2">${U.icon('lock')}<span>คุณเข้าสู่ระบบด้วยรหัสผ่านเริ่มต้น กรุณาตั้งรหัสผ่านใหม่ของคุณเองก่อนเริ่มใช้งาน</span></div>` : ''}
        <form id="pwForm" novalidate>
          <div class="field"><label for="pw-old">${forced ? 'รหัสผ่านเริ่มต้น' : 'รหัสผ่านปัจจุบัน'}</label><input class="input" id="pw-old" type="password" autocomplete="current-password" required></div>
          <div class="field"><label for="pw-new">รหัสผ่านใหม่</label><input class="input" id="pw-new" type="password" autocomplete="new-password" minlength="8" required><span class="hint">อย่างน้อย 8 ตัวอักษร</span></div>
          <div class="field"><label for="pw-new2">ยืนยันรหัสผ่านใหม่</label><input class="input" id="pw-new2" type="password" autocomplete="new-password" required></div>
          <button class="btn btn-block">${U.icon('check')} บันทึกรหัสผ่านใหม่</button>
        </form>
        ${forced ? `<button class="btn btn-ghost btn-sm mt-2" id="pwLogout">${U.icon('logout')} ออกจากระบบ</button>` : ''}
      </div></div>`;
    U.$('#pwForm').onsubmit = async (e) => {
      e.preventDefault();
      const oldPw = U.$('#pw-old').value, nw = U.$('#pw-new').value;
      if (nw.length < 8) return U.toast('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร', true);
      if (nw !== U.$('#pw-new2').value) return U.toast('ยืนยันรหัสผ่านใหม่ไม่ตรงกัน', true);
      const btn = U.$('button', e.target); btn.disabled = true;
      try {
        await S.changePassword(oldPw, nw);
        U.toast('ตั้งรหัสผ่านใหม่เรียบร้อย');
        location.hash = u.role === 'admin' ? '#/admin' : S.isStaff(u) ? '#/work' : forced ? '#/portal' : '#/profile';
      } catch (err) { U.toast(err.message, true); btn.disabled = false; }
    };
    U.$('#pwLogout') && (U.$('#pwLogout').onclick = () => { S.logout(); location.hash = '#/'; });
  }

  EXT.routes.profile = view;
  EXT.routes.password = passwordView;
})();
