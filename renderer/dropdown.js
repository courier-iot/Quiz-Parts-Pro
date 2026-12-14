// Quiz Parts Pro — searchable dropdown.
(function () {
  let openInstance = null;

  document.addEventListener('mousedown', (e) => {
    if (openInstance && !openInstance.el.contains(e.target)) openInstance.close();
  });

  class SearchDropdown {
    /**
     * @param {object} cfg
     *  label, options [{id,name}], value (id or null), onChange(id),
     *  anyLabel (string; omit with noAny), noAny (bool), placeholder
     */
    constructor(cfg) {
      this.cfg = cfg;
      this.value = cfg.value ?? null;
      this.active = -1;
      this.filtered = [];

      this.el = document.createElement('div');
      this.el.className = 'dd';

      this.btn = document.createElement('button');
      this.btn.type = 'button';
      this.btn.className = 'dd-btn';
      this.btn.setAttribute('aria-haspopup', 'listbox');
      this.btn.innerHTML = '<span class="dd-label"></span><span class="dd-value"></span><span class="dd-caret">▾</span>';
      this.btn.querySelector('.dd-label').textContent = cfg.label;

      this.panel = document.createElement('div');
      this.panel.className = 'dd-panel';
      this.panel.hidden = true;

      this.search = document.createElement('input');
      this.search.type = 'search';
      this.search.className = 'dd-search';
      this.search.placeholder = cfg.placeholder || `Search ${cfg.label.toLowerCase()}…`;

      this.list = document.createElement('ul');
      this.list.className = 'dd-list';
      this.list.setAttribute('role', 'listbox');

      this.panel.append(this.search, this.list);
      this.el.append(this.btn, this.panel);

      this.btn.addEventListener('click', () => (this.panel.hidden ? this.open() : this.close()));
      this.search.addEventListener('input', () => this.renderList());
      this.search.addEventListener('keydown', (e) => this.onKey(e));
      this.list.addEventListener('mousedown', (e) => {
        const li = e.target.closest('li[data-id]');
        if (!li) return;
        e.preventDefault();
        this.choose(li.dataset.id === '__any__' ? null : li.dataset.id);
      });

      this.updateButton();
    }

    allOptions() {
      const base = this.cfg.options || [];
      return this.cfg.noAny ? base : [{ id: '__any__', name: this.cfg.anyLabel || 'Any' }, ...base];
    }

    updateButton() {
      const opt = (this.cfg.options || []).find((o) => o.id === this.value);
      const text = opt ? opt.name : (this.cfg.anyLabel || 'Any');
      this.btn.querySelector('.dd-value').textContent = text;
      this.btn.classList.toggle('is-set', !!opt && !this.cfg.noAny);
    }

    renderList() {
      const q = this.search.value.trim().toLowerCase();
      this.filtered = this.allOptions().filter((o) => !q || o.name.toLowerCase().includes(q));
      this.list.innerHTML = '';
      if (!this.filtered.length) {
        const li = document.createElement('li');
        li.className = 'dd-empty';
        li.textContent = 'No matches';
        this.list.append(li);
        this.active = -1;
        return;
      }
      const currentId = this.value ?? '__any__';
      this.filtered.forEach((o, i) => {
        const li = document.createElement('li');
        li.dataset.id = o.id;
        li.textContent = o.name;
        li.setAttribute('role', 'option');
        if (o.id === currentId) li.classList.add('is-current');
        if (i === this.active) li.classList.add('is-active');
        this.list.append(li);
      });
    }

    open() {
      if (openInstance && openInstance !== this) openInstance.close();
      openInstance = this;
      this.panel.hidden = false;
      this.el.classList.add('is-open');
      this.search.value = '';
      this.active = -1;
      this.renderList();
      this.search.focus();
    }

    close() {
      this.panel.hidden = true;
      this.el.classList.remove('is-open');
      if (openInstance === this) openInstance = null;
    }

    onKey(e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!this.filtered.length) return;
        const d = e.key === 'ArrowDown' ? 1 : -1;
        this.active = (this.active + d + this.filtered.length) % this.filtered.length;
        this.renderList();
        const act = this.list.querySelector('.is-active');
        if (act) act.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const pick = this.filtered[this.active >= 0 ? this.active : 0];
        if (pick) this.choose(pick.id === '__any__' ? null : pick.id);
      } else if (e.key === 'Escape') {
        this.close();
        this.btn.focus();
      }
    }

    choose(id) {
      const changed = id !== this.value;
      this.value = id;
      this.updateButton();
      this.close();
      if (changed && this.cfg.onChange) this.cfg.onChange(id);
    }
  }

  window.SearchDropdown = SearchDropdown;
})();
