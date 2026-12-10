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
  const ready = 'Local model · Qwen3-4B';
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
    row.append(element('div', 'splugin-author', role === 'user' ? 'You' : 'Splugin'), bubble);
    messages.appendChild(row);
    scrollToLatest();
    return bubble;
  }

  function repositoryCard(repo) {
    const card = element('div', 'splugin-repository');
    const title = element('strong', '', repo.name + ' · ' + repo.license);
    const detail = element('p', 'splugin-repo-detail', repo.description);
    const controls = element('div', 'splugin-repo-controls');
    const source = element('button', 'btn small', 'View repository');
    const inspect = element('button', 'btn small', 'Check compatibility');
    const state = element('div', 'splugin-repo-status');
    state.setAttribute('role', 'status');
    source.type = inspect.type = 'button';
    source.onclick = () => window.wb.openExternal(repo.url);
    inspect.onclick = async () => {
      inspect.disabled = true;
      state.textContent = 'Checking the repository revision, license, and entry point…';
      try {
        const result = await window.wb.spluginGitHubInspect(repo.name);
        if (!result.ok) {
          state.textContent = result.error;
          return;
        }
        const plan = result.value;
        state.textContent = plan.explanation + ' · Commit ' + plan.revision.slice(0, 10) + ' · ' + plan.files + ' source files.';
        const install = element('button', 'btn small primary', 'Download and install');
        install.type = 'button';
        controls.append(install);
        inspect.hidden = true;
        install.onclick = async () => {
          install.disabled = true;
          state.textContent = 'Downloading the pinned revision, checking files, and installing the workspace…';
          try {
            const completed = await window.wb.spluginGitHubInstall(plan.token);
            if (!completed.ok) {
              state.textContent = completed.error;
              inspect.hidden = false;
              install.remove();
              return;
            }
            state.textContent = 'Installed ' + completed.value.name + ' in Workbench.';
            install.textContent = 'Open workspace';
            install.disabled = false;
            install.onclick = () => openInstalled(completed.value.id);
          } catch (_) {
            state.textContent = 'Installation was interrupted. Check compatibility again.';
            inspect.hidden = false;
            install.remove();
          }
          scrollToLatest();
        };
      } catch (_) {
        state.textContent = 'Could not check this repository. Try again.';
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
        const button = element('button', 'splugin-match', 'Open Word to PDF');
        button.type = 'button';
        button.onclick = () => openInstalled(output.workspaceId);
        bubble.append(button);
        scrollToLatest();
      }
      return;
    }
    if (output.action === 'clarify') {
      message('assistant', output.question);
      context.push('Splugin: ' + output.question);
      return;
    }

    lastSearch = output;
    const bubble = message('assistant');
    bubble.append(element('p', '', result.localOnly
      ? 'BentoPDF 可以把 PDF 转成 Word。点击下方 BentoPDF，再点 Install。安装后选择 PDF to Word (offline)，生成的 DOCX 会保存在原 PDF 旁边。离线转换需要 Windows 和本机的 pdf2docx 运行环境。'
      : githubOnly
      ? 'Searching GitHub for open-source projects using your previous request.'
      : 'I used these requirements to search the Plugin Store and GitHub.'));
    const keywords = element('div', 'splugin-keywords');
    for (const keyword of output.keywords) keywords.append(element('span', '', keyword));
    bubble.append(keywords);
    if (output.must_have.length) {
      const conditions = element('ul');
      for (const condition of output.must_have) conditions.append(element('li', '', condition));
      bubble.append(element('h3', '', 'Required features'), conditions);
    }
    if (!githubOnly && !matches.length) {
      bubble.append(element('p', '', 'No matches in the Plugin Store.'));
    }
    if (matches.length) {
      bubble.append(element('h3', '', 'Plugin Store matches'));
      for (const item of matches) {
        const button = element('button', 'splugin-match', item.name);
        button.type = 'button';
        if (item.summary) button.append(element('span', '', item.summary));
        button.onclick = () => openCandidate(item.id);
        bubble.append(button);
      }
    }
    if (result.localOnly) { scrollToLatest(); return; }
    bubble.append(element('h3', '', 'Open-source GitHub matches'));
    if (githubError) bubble.append(element('p', '', github.length
      ? 'Live search failed. Previously verified repositories are shown below. ' + githubError
      : 'Could not reach GitHub. ' + githubError));
    if (!githubError && !github.length) bubble.append(element('p', '', 'No matching repositories with a clear license were found.'));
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
    status.textContent = 'Searching for plugins…';
    renderControls();
    try {
      const result = await window.wb.spluginAsk({ text, context: context.slice(-4), lastSearch });
      if (result.ok) {
        context = [...context.slice(-3), 'User: :' + text];
        renderReply(result);
      } else {
        message('error', result.error);
      }
    } catch (_) {
      message('error', 'Could not connect to the local model. Try again.');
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
    status.textContent = 'Stopping…';
    try { await window.wb.spluginStop(); }
    catch (_) { status.textContent = 'Could not stop the search. Try again.'; stop.disabled = false; }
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
