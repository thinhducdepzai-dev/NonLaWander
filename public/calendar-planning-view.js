import { dayOf, momentLabel, timeOf } from './calendar.js';
import { describeLimits, intakeLimits, intakeVibes, planningForm, planningIssue, planningOptionRequest, planningPriceNotice, planningQuestions } from './calendar-planning.js';
import { eventSessionById, placeById, vibes } from './data.js';
import { icon } from './icons.js';
import { wardPreference } from './wards.js';
import { setupWardPicker } from './ward-picker.js';
import { appendTopicCitations } from './ai-options.js';

const $ = (id) => document.getElementById(id);

export function setupCalendarPlanning({ getTrip, getCalendar, save, preview, apply, undo, ai, getAiMode, isActive }) {
  const form = $('calendar-planning-form');
  const choices = $('calendar-planning-choices');
  const people = $('calendar-planning-people');
  const limitsLabel = $('calendar-planning-limits');
  const useIntake = $('calendar-planning-use-intake');
  const peopleOptions = [...people.querySelectorAll('input')];
  const numberField = $('calendar-planning-number-field');
  const number = $('calendar-planning-number');
  const free = $('calendar-planning-custom');
  const title = $('calendar-planning-question');
  const content = $('calendar-planning-body');
  const result = $('calendar-planning-result');
  const error = $('calendar-planning-error');
  const wardsRoot = $('calendar-planning-wards');
  const previewPanel = $('calendar-planning-preview');
  const previewStatus = $('calendar-planning-preview-status');
  const modelSelect = $('calendar-planning-model');
  const submit = $('calendar-planning-submit');
  let shown;
  let busy;
  const wardPicker = setupWardPicker(wardsRoot, (wardIds) => update({ ids: [], custom: '', wardIds }));
  let context;
  let peopleChoice;
  let peopleValue;

  function render() {
    const trip = getTrip();
    const progress = planningForm(trip);
    const question = planningQuestions[progress.step];
    if (shown?.tripId !== trip.id) shown = undefined;
    const activePreview = !!shown;
    const loading = busy === trip.id;
    const mode = getAiMode();
    const done = progress.result && !progress.result.undone;
    const finalStep = progress.step === planningQuestions.length - 1;
    const value = progress.answers[question.key];
    const choosingWards = question.type === 'wards';
    const key = `${trip.id}/${question.key}`;
    const changed = key !== context;
    if (changed) {
      error.textContent = '';
      number.removeAttribute('aria-invalid');
      context = key;
    }
    $('calendar-planning-step').textContent = `Bước ${progress.step + 1}/${planningQuestions.length}`;
    const bar = $('calendar-planning-progress');
    bar.max = planningQuestions.length;
    bar.value = progress.step + 1;
    $('calendar-planning-progress-group').hidden = !!done || activePreview;
    $('calendar-planning-controls').hidden = !!done || activePreview;
    previewPanel.hidden = !!done || !activePreview;
    result.hidden = !done;
    $('calendar-planning-actions').hidden = !!done;
    $('calendar-planning-back').hidden = progress.step === 0;
    $('calendar-planning-skip').hidden = finalStep || choosingWards || Boolean(question.required);
    $('calendar-planning-model-field').hidden = !mode || !finalStep || activePreview;
    modelSelect.options[1].textContent = mode === 'openai' ? 'OpenAI' : 'AI giả lập';
    form.setAttribute('aria-busy', loading);
    $('calendar-planning-status').textContent = loading ? 'Đang tìm phương án…' : '';
    submit.disabled = loading || (activePreview && !!shown.options[shown.selected]?.error);
    submit.textContent = activePreview ? 'Xác nhận áp dụng vào nháp' : finalStep ? 'Xem phương án' : 'Xác nhận';
    if (done) {
      renderReceipt(progress.result, trip.draft.calendarUndoId);
      content.scrollTop = 0;
      return;
    }

    if (activePreview) {
      renderPreview();
      return;
    }

    title.textContent = question.title;
    $('calendar-planning-hint').textContent = question.type === 'multiple' ? 'Có thể chọn nhiều mục'
      : question.key === 'transport' ? 'Bản demo hiện tính đường đi bộ.' : '';
    const calendar = getCalendar();
    const when = dayOf(calendar.start) === dayOf(calendar.end)
      ? `${momentLabel(calendar.start)}–${timeOf(calendar.end)}`
      : `${momentLabel(calendar.start)} → ${momentLabel(calendar.end)}`;
    $('calendar-planning-range').textContent = when;
    $('calendar-planning-range').hidden = progress.step !== 0;
    const choosingPeople = question.key === 'people';
    const limits = progress.answers.limits;
    const available = choosingPeople && intakeLimits(trip);
    limitsLabel.hidden = !choosingPeople || !(available || limits);
    useIntake.checked = Boolean(limits);
    if (!limitsLabel.hidden) {
      limitsLabel.querySelector('span').textContent = available ? describeLimits(available)
        : 'Khung chuyến đã đổi. Hãy bỏ chọn để lập lịch theo giờ hiện tại.';
    }
    if (question.key === 'budget' && limits?.budget) {
      title.textContent = 'Bạn muốn đặt thêm trần mỗi người cho lịch nháp không?';
      $('calendar-planning-hint').textContent = [describeLimits(limits),
        'Bỏ qua vẫn giữ giới hạn từ cuộc trao đổi cho lần lập lịch này.', planningPriceNotice()].join(' ');
    }
    people.hidden = !choosingPeople;
    if (choosingPeople) {
      if (changed || value !== peopleValue) {
        const count = String(Number(value));
        peopleChoice = peopleOptions.some((option) => option.value === count) ? count : 'other';
      }
      peopleValue = value;
      for (const option of peopleOptions) option.checked = option.value === peopleChoice;
    }
    numberField.hidden = question.type !== 'number' || (choosingPeople && peopleChoice !== 'other');
    if (question.type === 'number') {
      $('calendar-planning-number-label').textContent = choosingPeople ? 'Số người' : question.label;
      if (number.value !== value) number.value = value;
    }
    wardsRoot.hidden = !choosingWards;
    $('calendar-planning-previous-area').hidden = true;
    if (choosingWards) {
      wardPicker.render(value.wardIds, trip.id);
      const legacy = planningQuestions.find(({ key }) => key === 'area').options
        .filter(({ id }) => value.ids?.includes(id)).map(({ label }) => label);
      $('calendar-planning-previous-area').hidden = !legacy.length && !value.custom;
      $('calendar-planning-previous-area').textContent = `Khu vực du lịch đã lưu: ${[...legacy, value.custom].filter(Boolean).join(', ')}.`;
    }
    choices.hidden = choosingWards || !question.options;
    const imported = question.key === 'vibe' ? intakeVibes(trip) : [];
    if (imported.length) $('calendar-planning-hint').textContent =
      'Đã điền sở thích từ cuộc trao đổi. Bạn có thể bỏ từng mục hoặc bỏ qua bước này.';
    if (!choices.hidden && choices.dataset.question !== key) {
      choices.dataset.question = key;
      const options = question.key === 'vibe'
        ? question.options.filter(option => vibes.includes(option) || imported.includes(option.id) || value.ids.includes(option.id))
        : question.options;
      choices.replaceChildren(...options.map((option) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'ai-pill';
        button.dataset.planningChoice = option.id;
        const mark = document.createElement('span');
        mark.innerHTML = icon('check');
        mark.className = 'planning-choice-mark';
        mark.setAttribute('aria-hidden', 'true');
        button.append(mark, option.label);
        return button;
      }), $('calendar-planning-other'));
    }
    if (!choices.hidden) {
      for (const button of choices.querySelectorAll('[data-planning-choice]')) {
        button.setAttribute('aria-pressed', value.ids.includes(button.dataset.planningChoice));
      }
    }
    const showCustom = value?.customOpen ?? Boolean(value?.custom);
    $('calendar-planning-custom-field').hidden = !question.custom || !showCustom;
    $('calendar-planning-other').setAttribute('aria-expanded', !!question.custom && showCustom);
    $('calendar-planning-custom-label').textContent = question.custom ?? '';
    if (question.custom && free.value !== value.custom) free.value = value.custom;
    if (changed) content.scrollTop = 0;
  }

  function renderPreview() {
    const { options, selected, notice } = shown;
    const item = options[selected];
    const list = $('calendar-planning-option-list');
    const current = list.querySelector(':checked');
    if (current !== document.activeElement || list.children.length !== options.length ||
        current?.value !== String(selected)) {
      list.replaceChildren(...options.map(({ names }, index) => {
        const wrapper = document.createElement('div');
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'planning-option';
        input.value = index;
        input.checked = selected === index;
        label.append(input, names);
        wrapper.append(label);
        return wrapper;
      }));
    }
    $('calendar-planning-options').hidden = options.length < 2;
    previewStatus.textContent = notice || '';
    const reasoning = $('calendar-planning-reason');
    reasoning.hidden = !item.impact || (!item.ids && !item.impact.citations?.length);
    reasoning.textContent = reasoning.hidden ? '' : item.reason;
    if (!reasoning.hidden) appendTopicCitations(reasoning, item.impact.citations);
    const sections = item.impact ? [...item.impact.times, item.impact.cost, ...item.impact.legs, ...item.impact.notes] : [item.error];
    $('calendar-planning-impact').replaceChildren(...sections.map((text) => {
      const row = document.createElement('li');
      row.textContent = String(text ?? '').replace(/\bLibrary\b/g, 'Explore');
      return row;
    }));
  }

  $('calendar-planning-option-list').addEventListener('change', (event) => {
    shown.selected = Number(event.target.value);
    render();
  });

  async function showOptions() {
    const trip = getTrip();
    const calendar = getCalendar();
    const { answers } = planningForm(trip);
    const input = modelSelect.value === 'model' && getAiMode() ? planningOptionRequest(trip, calendar, answers) : undefined;
    let result;
    if (input?.candidates.length) {
      busy = trip.id;
      render();
      try { result = await ai.options(input); }
      finally {
        if (busy === trip.id) busy = undefined;
        if (getTrip()?.id === trip.id) render();
      }
      const currentTrip = getTrip();
      if (currentTrip?.id !== trip.id || !isActive()) return;
      if (planningForm(currentTrip).step !== planningQuestions.length - 1 ||
          JSON.stringify(planningForm(currentTrip).answers) !== JSON.stringify(answers)) {
        error.textContent = 'Câu trả lời vừa thay đổi. Hãy xem lại phương án.';
        return;
      }
    }
    const options = [];
    const signatures = new Set();
    for (const { ids, reason } of result?.options ?? []) {
      const prepared = preview(trip.id, ids);
      if (prepared.error || !prepared.impact?.times.length || signatures.has(prepared.signature)) continue;
      signatures.add(prepared.signature);
      const names = ids.map((id) => input.candidates.find((candidate) => candidate.id === id).name).join(', ');
      options.push({ ...prepared, ids, reason, names });
    }
    const notice = result?.notice ?? (result?.options && !options.length
      ? 'Các phương án AI chưa vừa lịch. Đang dùng luật cục bộ.'
      : result?.options && options.length < result.options.length
      ? 'Chỉ hiện phương án còn khả thi và khác nhau trong lịch hiện tại.'
      : input && !input.candidates.length ? 'Explore chưa có ứng viên khớp. Đang dùng luật cục bộ.' : '');
    shown = { tripId: trip.id, selected: 0, notice,
      options: options.length ? options : [{ ...preview(trip.id), reason: 'Luật cục bộ' }] };
    if (JSON.stringify(calendar) !== JSON.stringify(getCalendar())) {
      shown.notice = ['Lịch vừa thay đổi. Các phương án đã được kiểm tra theo nháp hiện tại.', notice].filter(Boolean).join(' ');
    }
    render();
    content.scrollTop = 0;
    $('calendar-planning-preview-title').focus({ preventScroll: true });
  }

  async function confirmOption() {
    const pending = shown;
    const selected = pending.options[pending.selected];
    const outcome = await apply({ candidateIds: selected.ids, expected: selected.fingerprint });
    if (shown !== pending || !isActive()) return;
    if (outcome.trip) {
      shown = undefined;
      render();
      $('calendar-planning-result-title').focus({ preventScroll: true });
    } else {
      shown.notice = outcome.stale ? 'Nháp vừa thay đổi. Xem lại tác động rồi xác nhận lần nữa.' : outcome.error;
      shown.options = shown.options.map((item) => ({ ...item, ...preview(shown.tripId, item.ids) }));
      render();
      previewStatus.scrollIntoView({ block: 'nearest' });
    }
  }

  function renderReceipt(receipt, undoId) {
    const list = $('calendar-planning-changes');
    const heading = $('calendar-planning-result-title');
    heading.textContent = receipt.added.length || receipt.attached.length || receipt.preferencesChanged
      ? 'Đã cập nhật lịch nháp' : 'Lịch nháp giữ nguyên';
    const geography = wardPreference(getTrip().wardIds);
    const places = getCalendar().events.filter(({ placeId }) => placeId).map(({ placeId, sessionId }) => ({
      id: placeId, name: eventSessionById[sessionId]?.name ?? placeById[placeId]?.name,
    }));
    const notes = receipt.notes.map((note) => {
      const place = places.find((entry) => note.startsWith(`${entry.name} nằm ngoài các phường ưu tiên`));
      return place && geography.describe(place).status === 'unverified' ? geography.note([place]) : note;
    });
    const lines = [
      ...receipt.attached.map((item) => `Đã gắn ${item}`),
      ...receipt.added.map((item) => `Đã thêm ${item}`),
      receipt.preferencesChanged && 'Đã cập nhật số người hoặc ngân sách.',
      ...notes,
    ].filter(Boolean);
    if (!lines.length) lines.push('Các địa điểm phù hợp đã có trong lịch.');
    list.replaceChildren(...lines.map((text) => {
      const row = document.createElement('li');
      row.textContent = String(text ?? '').replace(/\bLibrary\b/g, 'Explore');
      return row;
    }));
    $('calendar-planning-undo').hidden = !receipt.undoId || receipt.undoId !== undoId;
  }

  function current() {
    const progress = planningForm(getTrip());
    const question = planningQuestions[progress.step];
    return { progress, question, value: progress.answers[question.key] };
  }

  function update(value, step) {
    const { question } = current();
    return save({ key: question.key, value, step,
      ...(question.key === 'people' && !limitsLabel.hidden && { useIntake: useIntake.checked }) });
  }

  function go(step) {
    error.textContent = '';
    number.removeAttribute('aria-invalid');
    update(current().value, step);
    content.scrollTop = 0;
    title.focus({ preventScroll: true });
  }

  useIntake.addEventListener('change', () => update(current().value));
  people.addEventListener('change', (event) => {
    peopleChoice = event.target.value;
    peopleValue = peopleChoice === 'other' ? '' : peopleChoice;
    error.textContent = '';
    number.removeAttribute('aria-invalid');
    update(peopleValue);
  });

  number.addEventListener('input', () => {
    if (current().question.key === 'people') peopleValue = number.value;
    update(number.value);
    error.textContent = '';
    number.removeAttribute('aria-invalid');
  });
  free.addEventListener('input', () => {
    const { value } = current();
    update({ ...value, custom: free.value });
  });
  choices.addEventListener('click', (event) => {
    const button = event.target.closest('[data-planning-choice]');
    if (!button) return;
    const { question, value } = current();
    const { planningChoice: id } = button.dataset;
    const ids = value.ids.includes(id) ? value.ids.filter((item) => item !== id)
      : question.type === 'single' ? [id] : [...value.ids, id];
    update({ ...value, ids });
  });
  $('calendar-planning-other').addEventListener('click', () => {
    const { value } = current();
    const opened = !(value.customOpen ?? Boolean(value.custom));
    update({ ...value, customOpen: opened });
    if (opened) free.focus();
  });
  $('calendar-planning-back').addEventListener('click', () => {
    if (shown) {
      shown = undefined;
      render();
      title.focus();
    } else go(current().progress.step - 1);
  });
  $('calendar-planning-skip').addEventListener('click', () => {
    const { progress, question } = current();
    update(question.type === 'number' ? '' : { ids: [], custom: '' }, progress.step + 1);
    content.scrollTop = 0;
    title.focus({ preventScroll: true });
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (busy === getTrip().id) return;
    if (shown) return confirmOption();
    const { progress, question, value } = current();
    const message = planningIssue(question, value);
    if (message) {
      error.textContent = message;
      number.setAttribute('aria-invalid', 'true');
      number.focus();
      return;
    }
    if (progress.step < planningQuestions.length - 1) {
      go(progress.step + 1);
      return;
    }
    showOptions();
  });
  $('calendar-planning-undo').addEventListener('click', async () => {
    const receipt = planningForm(getTrip()).result;
    if (receipt?.undoId && await undo(receipt.undoId)) {
      error.textContent = 'Đã hoàn tác lần lập lịch.';
      title.focus({ preventScroll: true });
    }
  });
  $('calendar-planning-edit').addEventListener('click', () => go(0));

  return { render };
}
