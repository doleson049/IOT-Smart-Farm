/* ============================================================================
 * ไฟล์: app.js
 * วัตถุประสงค์: ระบบจัดการอุปกรณ์ IoT Smart Farm (Auth + RLS + Search + Storage)
 * ============================================================================ */

const SUPABASE_URL = 'https://ayviszjcqkjhappexyeb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_67szqdD0bomiBAAf4JdYnw_oLB_HQSa';
const STORAGE_BUCKET = 'smart-farm-images';
const TABLE_NAME = 'smart_farm_devices';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let currentUser = null;

// ----------------------------------------------------------------------------
// 1. อ้างอิง DOM Elements
// ----------------------------------------------------------------------------
const authSection       = document.getElementById('authSection');
const appSection        = document.getElementById('appSection');
const emailInput        = document.getElementById('emailInput');
const passwordInput     = document.getElementById('passwordInput');
const loginBtn          = document.getElementById('loginBtn');
const signupBtn         = document.getElementById('signupBtn');
const authMessage       = document.getElementById('authMessage');
const userEmailDisplay  = document.getElementById('userEmailDisplay');
const logoutBtn         = document.getElementById('logoutBtn');

const deviceForm      = document.getElementById('deviceForm');
const deviceName      = document.getElementById('deviceName');
const greenhouseName  = document.getElementById('greenhouseName');
const gpioPin         = document.getElementById('gpioPin');
const deviceType      = document.getElementById('deviceType');
const readingNote     = document.getElementById('readingNote');
const deviceImage     = document.getElementById('deviceImage');
const submitDeviceBtn = document.getElementById('submitDeviceBtn');
const searchInput     = document.getElementById('searchInput');
const filterType      = document.getElementById('filterType');
const deviceList      = document.getElementById('deviceList');
const deviceCount     = document.getElementById('deviceCount');
const refreshBtn      = document.getElementById('refreshBtn');

function showAuthMessage(text, isError = false) {
  authMessage.textContent = text;
  authMessage.style.color = isError ? '#dc2626' : '#166534';
}

// ----------------------------------------------------------------------------
// 2. ระบบสมาชิก (Authentication)
// ----------------------------------------------------------------------------
async function handleSignUp() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || password.length < 6) {
    showAuthMessage('กรุณากรอกอีเมลและรหัสผ่านอย่างน้อย 6 ตัวอักษร', true);
    return;
  }

  showAuthMessage('กำลังสมัครสมาชิก...');
  const { data, error } = await supabaseClient.auth.signUp({ email, password });

  if (error) {
    showAuthMessage(`สมัครสมาชิกไม่สำเร็จ: ${error.message}`, true);
    return;
  }

  if (data.session) {
    showAuthMessage('สมัครสมาชิกและเข้าสู่ระบบสำเร็จ!');
  } else {
    showAuthMessage('สมัครสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี หรือปิด Confirm Email ใน Dashboard');
  }
}

async function handleSignIn() {
  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAuthMessage('กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน', true);
    return;
  }

  showAuthMessage('กำลังเข้าสู่ระบบ...');
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

  if (error) {
    showAuthMessage(`เข้าสู่ระบบไม่สำเร็จ: ${error.message}`, true);
    return;
  }
  showAuthMessage('');
}

async function handleSignOut() {
  await supabaseClient.auth.signOut();
}

function updateUIForUser(user) {
  currentUser = user;
  if (user) {
    authSection.classList.add('hidden');
    appSection.classList.remove('hidden');
    userEmailDisplay.textContent = user.email;
    fetchDevices();
  } else {
    authSection.classList.remove('hidden');
    appSection.classList.add('hidden');
    deviceList.innerHTML = '';
  }
}

// ----------------------------------------------------------------------------
// 3. [READ + FILTER + SEARCH] ดึงข้อมูลอุปกรณ์พร้อมค้นหาและกรองประเภท
// ----------------------------------------------------------------------------
async function fetchDevices() {
  if (!currentUser) return;

  let query = supabaseClient
    .from(TABLE_NAME)
    .select('*')
    .order('created_at', { ascending: false });

  const keyword = searchInput.value.trim();
  if (keyword) {
    query = query.or(`device_name.ilike.%${keyword}%,gpio_pin.ilike.%${keyword}%,greenhouse_name.ilike.%${keyword}%`);
  }

  const selectedType = filterType.value;
  if (selectedType !== 'ALL') {
    query = query.eq('device_type', selectedType);
  }

  const { data, error } = await query;

  if (error) {
    console.error('ดึงข้อมูลผิดพลาด:', error);
    alert(`ไม่สามารถดึงข้อมูลอุปกรณ์ได้: ${error.message}`);
    return;
  }

  renderDevices(data);
}

function renderDevices(devices) {
  deviceCount.textContent = devices.length;
  deviceList.innerHTML = '';

  if (devices.length === 0) {
    deviceList.innerHTML = '<li class="empty-state">ไม่พบข้อมูลอุปกรณ์ในโรงเรือน</li>';
    return;
  }

  devices.forEach((item) => {
    const li = document.createElement('li');
    li.className = `device-item ${item.is_active ? 'active' : 'inactive'}`;

    const leftDiv = document.createElement('div');
    leftDiv.className = 'device-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'device-checkbox';
    checkbox.checked = Boolean(item.is_active);
    checkbox.title = 'สถานะเปิดใช้งาน (ON / OFF)';
    checkbox.addEventListener('change', () => toggleDeviceActive(item.id, checkbox.checked));

    const contentDiv = document.createElement('div');
    contentDiv.className = 'device-content';

    const titleRow = document.createElement('div');
    const titleSpan = document.createElement('span');
    titleSpan.className = 'device-title';
    titleSpan.textContent = `${item.device_name} (${item.gpio_pin})`;

    const typeBadge = document.createElement('span');
    typeBadge.className = 'device-meta';
    typeBadge.textContent = `${item.device_type} • ${item.greenhouse_name}`;

    titleRow.append(titleSpan, typeBadge);
    contentDiv.appendChild(titleRow);

    const statusLine = document.createElement('p');
    statusLine.className = 'device-sub';
    const stateLabel = item.is_active ? 'สถานะ: ON (ทำงาน)' : 'สถานะ: OFF (ปิด/พัก)';
    statusLine.textContent = item.reading_note
      ? `${stateLabel} | ค่า/หมายเหตุ: ${item.reading_note}`
      : stateLabel;
    contentDiv.appendChild(statusLine);

    if (item.image_url) {
      const img = document.createElement('img');
      img.src = item.image_url;
      img.alt = item.device_name;
      img.className = 'device-thumb';
      contentDiv.appendChild(img);
    }

    leftDiv.append(checkbox, contentDiv);

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'device-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-edit';
    editBtn.textContent = 'แก้ไขค่า';
    editBtn.addEventListener('click', () => editDeviceReading(item.id, item.reading_note));

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-delete';
    deleteBtn.textContent = 'ลบ';
    deleteBtn.addEventListener('click', () => deleteDevice(item.id));

    actionsDiv.append(editBtn, deleteBtn);
    li.append(leftDiv, actionsDiv);
    deviceList.appendChild(li);
  });
}

// ----------------------------------------------------------------------------
// 4. [STORAGE + CREATE] อัปโหลดรูปภาพแล้วบันทึกข้อมูลอุปกรณ์
// ----------------------------------------------------------------------------
async function uploadImageIfSelected(file) {
  if (!file) return null;

  const fileExt = file.name.split('.').pop();
  const filePath = `${currentUser.id}/${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file);

  if (uploadError) {
    throw new Error(`อัปโหลดรูปไม่สำเร็จ (ตรวจสอบ Bucket '${STORAGE_BUCKET}' และ Policy): ${uploadError.message}`);
  }

  const { data } = supabaseClient.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(filePath);

  return data.publicUrl;
}

async function addDevice(event) {
  event.preventDefault();
  if (!currentUser) return;

  const name = deviceName.value.trim();
  const gh = greenhouseName.value.trim();
  const pin = gpioPin.value.trim();
  if (!name || !gh || !pin) return;

  submitDeviceBtn.disabled = true;
  submitDeviceBtn.textContent = 'กำลังบันทึก...';

  try {
    const file = deviceImage.files[0];
    const imageUrl = await uploadImageIfSelected(file);

    const { error } = await supabaseClient
      .from(TABLE_NAME)
      .insert([
        {
          device_name: name,
          greenhouse_name: gh,
          gpio_pin: pin,
          device_type: deviceType.value,
          reading_note: readingNote.value.trim() || null,
          is_active: true,
          image_url: imageUrl,
          user_id: currentUser.id
        }
      ]);

    if (error) throw error;

    deviceName.value = '';
    gpioPin.value = '';
    readingNote.value = '';
    deviceImage.value = '';
    await fetchDevices();
  } catch (err) {
    console.error(err);
    alert(err.message);
  } finally {
    submitDeviceBtn.disabled = false;
    submitDeviceBtn.textContent = '+ บันทึกอุปกรณ์';
  }
}

// ----------------------------------------------------------------------------
// 5. [UPDATE & DELETE] อัปเดตสถานะ ON/OFF, แก้ไขค่า และลบอุปกรณ์
// ----------------------------------------------------------------------------
async function toggleDeviceActive(id, isActive) {
  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .update({ is_active: isActive })
    .eq('id', id);

  if (error) alert(`อัปเดตสถานะไม่สำเร็จ: ${error.message}`);
  else await fetchDevices();
}

async function editDeviceReading(id, currentNote) {
  const updatedNote = prompt('แก้ไขค่าที่อ่านได้ / สถานะการทำงาน:', currentNote ?? '');
  if (updatedNote === null) return;

  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .update({ reading_note: updatedNote.trim() || null })
    .eq('id', id);

  if (error) alert(`แก้ไขไม่สำเร็จ: ${error.message}`);
  else await fetchDevices();
}

async function deleteDevice(id) {
  if (!confirm('ยืนยันการลบอุปกรณ์นี้ออกจากระบบ?')) return;

  const { error } = await supabaseClient
    .from(TABLE_NAME)
    .delete()
    .eq('id', id);

  if (error) alert(`ลบไม่สำเร็จ: ${error.message}`);
  else await fetchDevices();
}

// ----------------------------------------------------------------------------
// 6. ผูก Event Listeners
// ----------------------------------------------------------------------------
signupBtn.addEventListener('click', handleSignUp);
loginBtn.addEventListener('click', handleSignIn);
logoutBtn.addEventListener('click', handleSignOut);
deviceForm.addEventListener('submit', addDevice);
refreshBtn.addEventListener('click', fetchDevices);
searchInput.addEventListener('input', fetchDevices);
filterType.addEventListener('change', fetchDevices);

supabaseClient.auth.onAuthStateChange((_event, session) => {
  updateUIForUser(session?.user ?? null);
});
