const $ = id => document.getElementById(id);
const requests = new Map();
let sequence = 0;
let subject = '';
let library = { courses: [], generating: false };
let busy = false;
let polling = false;

function request(type, data = {}) {
  const requestId = ++sequence;
  return new Promise((resolve, reject) => {
    requests.set(requestId, { resolve, reject });
    window.parent.postMessage({ type: 'courseware', requestId, request: { type, ...data } }, '*');
  });
}

window.addEventListener('message', event => {
  if (event.source !== window.parent || event.data?.type !== 'courseware-result') return;
  const pending = requests.get(event.data.requestId);
  if (!pending) return;
  requests.delete(event.data.requestId);
  const result = event.data.result;
  if (result.ok) pending.resolve(result);
  else pending.reject(new Error(result.error || '操作失败。'));
});

function selectedCourse() {
  return library.courses.find(course => course.id === subject);
}

function feedback(message = '', error = false) {
  $('feedback').textContent = message;
  $('feedback').classList.toggle('error', error);
}

function showForm(show) {
  $('course-form').hidden = !show;
  $('new-course').setAttribute('aria-expanded', String(show));
  if (show) $('course-name').focus();
}

function syncButtons() {
  const course = selectedCourse();
  $('course').disabled = busy || !library.courses.length;
  $('new-course').disabled = busy;
  $('create').disabled = busy;
  $('import').disabled = busy || !course;
  $('generate').disabled = busy || library.generating || !course?.documents.some(doc => !doc.ready);
  $('generate').textContent = library.generating ? '生成中…' : '生成课件';
}

function renderDocument(doc) {
  const row = document.createElement('li');
  row.className = 'document';
  const info = document.createElement('div');
  info.className = 'document-info';
  const name = document.createElement('div');
  name.className = 'document-name';
  name.textContent = doc.name;
  info.append(name);
  if (doc.message) {
    const description = document.createElement('p');
    description.textContent = doc.message;
    description.classList.toggle('error', doc.status === '生成失败');
    info.append(description);
  }
  row.append(info);

  if (doc.ready) {
    const read = document.createElement('button');
    read.type = 'button';
    read.textContent = '打开课件';
    read.title = '在默认浏览器中打开';
    read.onclick = async () => {
      read.disabled = true;
      feedback();
      try {
        await request('open', { courseId: subject, documentId: doc.id });
      } catch (error) {
        feedback(error.message, true);
      } finally {
        read.disabled = false;
      }
    };
    row.append(read);
  } else {
    const status = document.createElement('span');
    status.className = 'document-status';
    status.textContent = doc.status;
    row.append(status);
  }
  return row;
}

function render() {
  if (!selectedCourse()) subject = library.courses[0]?.id || '';
  const options = library.courses.map(course => new Option(course.name, course.id));
  $('course').replaceChildren(...(options.length ? options : [new Option('暂无科目', '')]));
  $('course').value = subject;
  const course = selectedCourse();
  const docs = course?.documents || [];
  $('empty').hidden = docs.length > 0;
  $('empty').textContent = course ? '这个科目还没有课件，导入 PDF 后即可生成。' : '先新建一个科目，再导入 PDF。';
  $('documents').replaceChildren(...docs.map(renderDocument));
  syncButtons();
}

async function refresh() {
  library = await request('list');
  render();
}

async function perform(action) {
  if (busy) return;
  busy = true;
  feedback();
  syncButtons();
  try {
    await action();
    await refresh();
  } catch (error) {
    feedback(error.message, true);
  } finally {
    busy = false;
    syncButtons();
  }
}

$('new-course').onclick = () => showForm(true);
$('cancel-course').onclick = () => showForm(false);
$('course').onchange = () => { subject = $('course').value; feedback(); render(); };
$('create').onclick = () => perform(async () => {
  const name = $('course-name');
  if (!name.reportValidity()) return;
  const result = await request('create', { name: name.value });
  subject = result.id;
  name.value = '';
  showForm(false);
});
$('course-name').onkeydown = event => {
  if (event.key === 'Enter') $('create').click();
};
$('import').onclick = () => perform(async () => {
  const result = await request('import', { courseId: subject });
  if (result.canceled) return;
  const messages = ['已导入 ' + result.added + ' 份 PDF。'];
  if (result.skipped) messages.push('已跳过 ' + result.skipped + ' 份重复文件。');
  messages.push(...result.errors);
  feedback(messages.join(' '), result.errors.length > 0);
});
$('generate').onclick = () => perform(async () => {
  const result = await request('generate', { courseId: subject });
  if (result.queued) {
    const messages = ['正在处理 ' + result.queued + ' 份 PDF，请看列表中的进度。'];
    if (result.remaining) messages.push('还有 ' + result.remaining + ' 份待生成，本轮结束后可再次点击「生成课件」。');
    feedback(messages.join(' '));
  }
});
setInterval(async () => {
  if (!library.generating || busy || polling) return;
  polling = true;
  try {
    await refresh();
    if (!library.generating) {
      const remaining = selectedCourse()?.documents.filter(doc => !doc.ready).length ?? 0;
      const status = remaining ? '当前科目还有 ' + remaining + ' 份 PDF 待生成。' : '';
      feedback('生成任务已结束。' + status + '请查看各课件的状态。');
    }
  } catch (error) {
    feedback(error.message, true);
  } finally {
    polling = false;
  }
}, 1400);

window.parent.postMessage({ type: 'ready' }, '*');
refresh().catch(error => feedback(error.message, true));

