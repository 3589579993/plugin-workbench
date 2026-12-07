window.mountSplugin = (openCandidate, openInstalled) => {
  const host = document.getElementById('spluginHost');
  const scroll = document.getElementById('spluginScroll');
  const empty = document.getElementById('spluginEmpty');
  const messages = document.getElementById('spluginMessages');
  const form = document.getElementById('spluginForm');
  const input = document.getElementById('spluginInput');
  const send = document.getElementById('spluginSend');
  const stop = document.getElementById('spluginStop');
  const reset = document.getElementById('spluginReset');
  const status = document.getElementById('spluginStatus');
  const ready = '本地模型 · Qwen3-4B';
  let busy = false;
  let context = [];
  let lastSearch = null;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function scrollToLatest() { scroll.scrollTop = scroll.scrollHeight; }

  function message(role, text) {
    empty.classList.add('hidden');
    const row = element('article', 'splugin-message ' + role);
    const bubble = element('div', 'splugin-bubble', text);
    row.append(element('div', 'splugin-author', role === 'user' ? '你' : 'Splugin'), bubble);
    messages.appendChild(row);
    scrollToLatest();
    return bubble;
  }

  function repositoryCard(repo) {
    const card = element('div', 'splugin-repository');
    const title = element('strong', '', repo.name + ' · ' + repo.license);
    const detail = element('p', 'splugin-repo-detail', repo.description);
    const controls = element('div', 'splugin-repo-controls');
    const source = element('button', 'btn small', '查看仓库');
    const inspect = element('button', 'btn small', '检查适配');
    const state = element('div', 'splugin-repo-status');
    state.setAttribute('role', 'status');
    source.type = inspect.type = 'button';
    source.onclick = () => window.wb.openExternal(repo.url);
    inspect.onclick = async () => {
      inspect.disabled = true;
      state.textContent = '我正在检查仓库的版本、许可证和入口…';
      try {
        const result = await window.wb.spluginGitHubInspect(repo.name);
        if (!result.ok) {
          state.textContent = result.error;
          return;
        }
        const plan = result.value;
        state.textContent = plan.explanation + ' 提交 ' + plan.revision.slice(0, 10) + ' · ' + plan.files + ' 个源文件。';
        const install = element('button', 'btn small primary', '下载安装');
        install.type = 'button';
        controls.append(install);
        inspect.hidden = true;
        install.onclick = async () => {
          install.disabled = true;
          state.textContent = '我正在下载固定版本、校验文件并安装工作区…';
          try {
            const completed = await window.wb.spluginGitHubInstall(plan.token);
            if (!completed.ok) {
              state.textContent = completed.error;
              inspect.hidden = false;
              install.remove();
              return;
            }
            state.textContent = '我已安装「' + completed.value.name + '」到工作区。';
            install.textContent = '打开工作区';
            install.disabled = false;
            install.onclick = () => openInstalled(completed.value.id);
          } catch (_) {
            state.textContent = '安装中断，请重新检查适配。';
            inspect.hidden = false;
            install.remove();
          }
          scrollToLatest();
        };
      } catch (_) {
        state.textContent = '我暂时无法检查这个仓库，请重试。';
      } finally {
        inspect.disabled = false;
        scrollToLatest();
      }
    };
    controls.append(source, inspect);
    card.append(title);
    if (repo.description) card.append(detail);
    card.append(controls, state);
    return card;
  }

  function renderReply(result) {
    const { output, matches = [], github = [], githubError, githubOnly } = result;
    if (output.action === 'answer') {
      const bubble = message('assistant', output.message);
      if (output.workspaceId) {
        const button = element('button', 'splugin-match', '打开 Word 转 PDF');
        button.type = 'button';
        button.onclick = () => openInstalled(output.workspaceId);
        bubble.append(button);
        scrollToLatest();
      }
      return;
    }
    if (output.action === 'clarify') {
      message('assistant', output.question);
      context.push('Splugin：' + output.question);
      return;
    }

    lastSearch = output;
    const bubble = message('assistant');
    bubble.append(element('p', '', githubOnly
      ? '可以。我用刚才的需求在 GitHub 查找开源仓库。'
      : '我整理了这些检索条件，并查询了商城和 GitHub。'));
    const keywords = element('div', 'splugin-keywords');
    for (const keyword of output.keywords) keywords.append(element('span', '', keyword));
    bubble.append(keywords);
    if (output.must_have.length) {
      const conditions = element('ul');
      for (const condition of output.must_have) conditions.append(element('li', '', condition));
      bubble.append(element('h3', '', '必选条件'), conditions);
    }
    if (!githubOnly && !matches.length) {
      bubble.append(element('p', '', '商城中暂无匹配项。'));
    }
    if (matches.length) {
      bubble.append(element('h3', '', '商城候选'));
      for (const item of matches) {
        const button = element('button', 'splugin-match', item.name);
        button.type = 'button';
        if (item.summary) button.append(element('span', '', item.summary));
        button.onclick = () => openCandidate(item.id);
        bubble.append(button);
      }
    }
    bubble.append(element('h3', '', 'GitHub 开源候选'));
    if (githubError) bubble.append(element('p', '', github.length
      ? '实时搜索未完成，下面是我已知且已适配的仓库。' + githubError
      : '我暂时没能访问 GitHub。' + githubError));
    if (!githubError && !github.length) bubble.append(element('p', '', '我没有找到许可证明确的匹配仓库。'));
    for (const repo of github) bubble.append(repositoryCard(repo));
    scrollToLatest();
  }

  function renderControls() {
    send.disabled = busy || !input.value.trim();
    send.classList.toggle('hidden', busy);
    stop.classList.toggle('hidden', !busy);
    stop.disabled = false;
    reset.disabled = busy;
  }

  form.onsubmit = async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (busy || !text) return;

    message('user', text);
    input.value = '';
    busy = true;
    status.textContent = '正在理解需求并查找插件…';
    renderControls();
    try {
      const result = await window.wb.spluginAsk({ text, context: context.slice(-4), lastSearch });
      if (result.ok) {
        context = [...context.slice(-3), '用户：' + text];
        renderReply(result);
      } else {
        message('error', result.error);
      }
    } catch (_) {
      message('error', '无法连接本地模型，请重试。');
    } finally {
      busy = false;
      status.textContent = ready;
      renderControls();
      if (!host.classList.contains('hidden')) input.focus();
    }
  };

  input.oninput = renderControls;
  input.onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      if (!send.disabled) form.requestSubmit();
    }
  };
  stop.onclick = async () => {
    stop.disabled = true;
    status.textContent = '正在停止…';
    try { await window.wb.spluginStop(); }
    catch (_) { status.textContent = '停止失败，可以重试。'; stop.disabled = false; }
  };
  reset.onclick = () => {
    context = [];
    lastSearch = null;
    messages.replaceChildren();
    input.value = '';
    empty.classList.remove('hidden');
    renderControls();
    input.focus();
  };
  for (const button of empty.querySelectorAll('[data-prompt]')) {
    button.onclick = () => {
      input.value = button.dataset.prompt;
      renderControls();
      input.focus();
    };
  }
};
