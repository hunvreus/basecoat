import json
import unittest
from html.parser import HTMLParser
from pathlib import Path

from jinja2 import FileSystemLoader, StrictUndefined
from jinja2.sandbox import SandboxedEnvironment


class SelectMarkup(HTMLParser):
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "input" and attrs.get("type") == "hidden":
            self.value = attrs["value"]


class SelectTest(unittest.TestCase):
    def test_menu_alignment(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True, undefined=StrictUndefined)
        menu = env.get_template("menubar.html.jinja").module.menubar
        html = menu([{"label": "File", "items": [], "align": "end"}],
                    menu_template="dropdown-menu.html.jinja")
        self.assertIn('data-popover data-align="end"', html)
        plain = menu([{"label": "File", "items": [{"label": "Open"}]}],
                     menu_template="dropdown-menu.html.jinja")
        self.assertNotIn('data-align=', plain)
        nav = env.get_template("navigation-menu.html.jinja").module.navigation_menu
        html = nav([{"label": "Docs", "items": [{"label": "Intro", "url": "/"}]}, {"label": "Help", "url": "/help", "items": []}], align="center")
        self.assertIn('data-popover data-align="center"', html)
        self.assertIn('<a href="/help">Help</a>', html)
        self.assertEqual(html.count('aria-controls='), 1)

    def test_optional_group_label_in_strict_menus(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True, undefined=StrictUndefined)
        render = env.get_template("dropdown-menu.html.jinja").module.render_dropdown_items
        group = {"type": "group", "items": [{"label": "Open"}]}
        html = render([group])
        self.assertIn('role="group"', html)
        self.assertIn('Open', html)
        self.assertNotIn("aria-labelledby", html)
        self.assertNotIn("data-group-label", html)
        labeled = render([{**group, "id": "actions", "label": "Actions"}])
        self.assertIn('aria-labelledby="actions"', labeled)
        self.assertIn('id="actions">Actions</div>', labeled)

    def test_unlabeled_groups_in_strict_command_and_select(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True, undefined=StrictUndefined)
        for name in ("command", "select"):
            with self.subTest(name=name):
                macro = getattr(env.get_template(name + ".html.jinja").module, name)
                html = macro(id="example", items=[{"type": "group", "items": [{"label": "Open", "value": "open"}]}])
                self.assertIn('role="group"', html)
                self.assertIn("Open", html)
                self.assertNotIn("data-group-label", html)
                self.assertNotIn('aria-labelledby="group-label-', html)

    def test_preselected_labels_and_form_value(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True)
        select = env.get_template("select.html.jinja").module.select
        first = {"value": "a", "label": "A & B"}
        second = {"value": "b", "label": "Second"}
        items = [first, {"type": "group", "label": "More", "items": [second]}]
        for fmt, expected in [("value", ["a", "b"]), ("object", [first, second])]:
            with self.subTest(fmt=fmt):
                html = select(items=items, multiple=True, selected=["a", "b"], format=fmt)
                self.assertIn("<span>A &amp; B, Second</span>", html)
                markup = SelectMarkup()
                markup.feed(html)
                self.assertEqual(json.loads(markup.value), expected)

    def test_optional_inputs(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True)
        select = env.get_template("select.html.jinja").module.select
        self.assertIn("<span>Choose</span>", select(items=None, placeholder="Choose"))
        html = select(items=[{"type": "group", "items": [{"type": None, "label": "<b>Zero</b>", "value": 0}]}], selected=0)
        self.assertIn("<span>Zero</span>", html)
        self.assertNotIn('aria-labelledby="group-label-', html)
        combo = env.get_template("combobox.html.jinja").module.combobox
        for selected in [None, "", 0, "today's choice"]:
            markup = SelectMarkup()
            markup.feed(combo(selected=selected, format="object"))
            self.assertEqual(json.loads(markup.value), None if selected in (None, "") else {"label": selected, "value": selected})
        for selected, expected in [("", []), (0, [0])]:
            markup = SelectMarkup()
            markup.feed(combo(selected=selected, multiple=True))
            self.assertEqual(json.loads(markup.value), expected)
        tabs = env.get_template("tabs.html.jinja").module.tabs
        html = tabs(main_attrs=None, tablist_attrs=None, tabsets=[
            {"tab": "One", "tab_attrs": {"disabled": ""}, "panel_attrs": None},
            {"tab": "Two", "tab_attrs": None},
        ])
        self.assertNotRegex(html, r'<button[^>]*tabindex="0"[^>]*disabled')

    def test_object_defaults(self):
        root = Path(__file__).resolve().parents[2] / "src/templates/jinja"
        env = SandboxedEnvironment(loader=FileSystemLoader(root), autoescape=True)
        select = env.get_template("select.html.jinja").module.select
        items = [{"type": "separator"}, {"label": "Blue"}, {"value": "red"}]
        blue = {"label": "Blue", "value": "Blue"}
        red = {"label": "red", "value": "red"}
        for attrs, label, payload in [
            ({"multiple": True}, "", []),
            ({"multiple": True, "selected": ["missing"], "placeholder": "Pick"}, "Pick", []),
            ({}, "Blue", blue),
            ({"selected": "red"}, "red", red),
            ({"multiple": True, "selected": ["Blue", "red"]}, "Blue, red", [blue, red]),
        ]:
            with self.subTest(attrs=attrs):
                html = select(items=items, format="object", **attrs)
                self.assertIn(f"<span>{label}</span>", html)
                markup = SelectMarkup()
                markup.feed(html)
                self.assertEqual(json.loads(markup.value), payload)


if __name__ == "__main__":
    unittest.main()
