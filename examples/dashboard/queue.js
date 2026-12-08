const button = document.querySelector('#retry');
const job = document.querySelector('#job-status');
const message = document.querySelector('#announcement');
let attempts = 0;

button.addEventListener('click', () => {
  // 保持焦点留在同一行的重试按钮上；禁用语义与事件守卫一起防止重复提交。
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  job.classList.remove('failure');
  job.textContent = 'Retrying';
  message.textContent = 'Retrying Import 1042.';
  const attempt = ++attempts;
  setTimeout(() => {
    if (attempt === 1) {
      job.classList.add('failure');
      job.textContent = 'Failed · source still unavailable';
      message.textContent = 'Import 1042 failed again. You can retry.';
      button.removeAttribute('aria-disabled');
    } else {
      job.textContent = 'Queued';
      message.textContent = 'Import 1042 is queued.';
    }
  }, 450);
});
