"""Run the source questions with real PyTorch and compare with the PDF answers.

Run with the project venv:  .venv/Scripts/python scripts/verify-answers.py
Output: source-materials/output-data/answer-verification.json

Short questions: each snippet sets `result` in the PDF's answer format; the
comparison ignores spacing, number formatting (0.5000 = 0.5), thousands commas,
units (개, 장) and torch.Size(...) wrappers.
Choice questions: each snippet sets `observed` (what PyTorch did) and `ok`
(whether that behavior matches the PDF's answer option).
A mismatch never changes the answer key; it becomes a `참고:` note in the
explanation (docs/EXPLANATION_GUIDE.md).
"""
import contextlib
import io
import json
import math
import re
import sys
import warnings
from pathlib import Path

import torch
import torch.nn as nn
import torch.nn.functional as F
import torch.optim as optim
from torch.utils.data import DataLoader, TensorDataset

ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / "public" / "data" / "question-bank.json"
OUT = ROOT / "source-materials" / "output-data" / "answer-verification.json"

# Source code blocks shared by several questions (verbatim from the PDF body).
SRC_MODEL_SIGMOID = '''
class Model(nn.Module):
    def __init__(self, inputs):
        super(Model, self).__init__()
        self.layer = nn.Linear(inputs, 1)
        self.activation = nn.Sigmoid()
    def forward(self, x):
        x = self.layer(x)
        x = self.activation(x)
        return x
model = Model(1)
'''
SRC_MODEL_SEQUENTIAL = '''
class Model(nn.Module):
    def __init__(self):
        super(Model, self).__init__()
        self.layer1 = nn.Sequential(
            nn.Conv2d(in_channels=3, out_channels=64, kernel_size=5),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2))
        self.layer2 = nn.Sequential(
            nn.Conv2d(in_channels=64, out_channels=30, kernel_size=5),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2))
        self.layer3 = nn.Sequential(
            nn.Linear(in_features=30*5*5, out_features=10, bias=True))
    def forward(self, x):
        x = self.layer1(x)
        x = self.layer2(x)
        x = x.view(x.shape[0], -1)
        x = self.layer3(x)
        return x
model = Model()
'''
SRC_NEURALNET = '''
class NeuralNet(nn.Module):
    def __init__(self):
        super(NeuralNet, self).__init__()
        self.conv1 = nn.Conv2d(1, 6, 3)
        self.conv2 = nn.Conv2d(6, 16, 3)
        self.fc1 = nn.Linear(16 * 5 * 5, 120)
        self.fc2 = nn.Linear(120, 84)
        self.fc3 = nn.Linear(84, 10)
    def forward(self, x):
        x = F.max_pool2d(F.relu(self.conv1(x)), (2, 2))
        x = F.max_pool2d(F.relu(self.conv2(x)), 2)
        x = x.view(-1, self.num_flat_features(x))
        x = F.relu(self.fc1(x))
        x = F.relu(self.fc2(x))
        x = self.fc3(x)
        return x
    def num_flat_features(self, x):
        size = x.size()[1:]
        num_features = 1
        for s in size:
            num_features *= s
        return num_features
net = NeuralNet()
'''
SRC_LINEAR_REGRESSION = '''
X = torch.randn(100, 1) * 10
y = X + 3 * torch.randn(100, 1)
class LinearRegressionModel(nn.Module):
    def __init__(self):
        super(LinearRegressionModel, self).__init__()
        self.linear = nn.Linear(1, 1)
    def forward(self, x):
        return self.linear(x)
model = LinearRegressionModel()
criterion = nn.MSELoss()
optimizer = optim.SGD(model.parameters(), lr=0.001)
'''


def size(t):
    return str(tuple(t.shape)) if hasattr(t, "shape") else str(tuple(t))


def numel(m):
    return sum(p.numel() for p in m.parameters())


def out_size(i, k, p=0, s=1, d=1):
    """Output size measured by running a real Conv2d on a dummy input."""
    conv = nn.Conv2d(1, 1, k, stride=s, padding=p, dilation=d)
    return conv(torch.zeros(1, 1, i, i)).shape[-1]


def raises(fn):
    try:
        fn()
    except Exception as exc:  # noqa: BLE001 - we record the exception type
        return type(exc).__name__ + ": " + str(exc).splitlines()[0][:120]
    return None


SHORT = {
    6: "x = torch.tensor([3, 2.3]); result = str(x.dtype)",
    7: "x = torch.zeros(4, 2, dtype=torch.long); result = str(x.dtype)",
    8: "x = torch.tensor([3, 2.3]); x = x.new_ones(2, 4, dtype=torch.double); result = f'{x.shape} / {x.dtype}'",
    10: "result = repr(torch.FloatTensor([1.7, -1.7]).int())",
    11: "ft = torch.FloatTensor([1, 2, 3]); result = f'{ft.half().dtype} / {ft.short().dtype} / {ft.long().dtype}'",
    14: "t0 = torch.tensor(0); result = f'{t0.ndim} / {t0.shape}'",
    15: "t = torch.tensor([[1, 2, 3], [4, 5, 6]]); result = f'{t.ndim} / {t.shape}'",
    18: "a = torch.tensor([[-0.8, 0.3]]); result = repr(torch.clamp(a, -0.5, 0.5))",
    19: "result = repr(torch.floor(torch.tensor([-0.8, 0.3])))",
    20: "x = torch.tensor([[1., 7., 3.], [4., 2., 9.]]); v, i = x.max(dim=0); result = f'values = {v.tolist()} / indices = {i.tolist()}'",
    21: "x = torch.tensor([[1., 7., 3.], [4., 2., 9.]]); v, i = x.max(dim=1); result = f'values = {v.tolist()} / indices = {i.tolist()}'",
    22: "x = torch.tensor([[1., 2.], [3., 4.]]); y = torch.tensor([[0., 1.], [1., 0.]]); result = f'{(x * y).tolist()} / {torch.matmul(x, y).tolist()}'",
    23: "x = torch.tensor([1., 2.]); y = torch.tensor([10., 20.]); y.add_(x); result = f'{x!r} / {y!r}'",
    24: "x = torch.Tensor([[1, 2], [3, 4]]); result = f'{x[:, 1]!r} / {x[1, :]!r}'",
    25: "x = torch.randn(4, 5); result = f'{size(x.view(20))} / {size(x.view(5, -1))} / {size(x.view(-1, 10))}'",
    27: "t = torch.rand(3, 3); result = f'{t.unsqueeze(dim=0).shape} / {t.unsqueeze(dim=2).shape} / {torch.rand(2, 1, 3, 1).squeeze().shape}'",
    28: "x = torch.FloatTensor([1, 4]); y = torch.FloatTensor([2, 5]); z = torch.FloatTensor([3, 6]); result = str(torch.stack([x, y, z]).shape)",
    29: "a = torch.rand(1, 3, 3); b = torch.rand(1, 3, 3); result = f'{size(torch.cat((a, b), dim=1))} / {size(torch.cat((a, b), dim=2))}'",
    30: "tensor = torch.rand(3, 6); c = torch.chunk(tensor, 3, dim=1); s = torch.split(tensor, 3, dim=1); result = f'chunk: {len(c)}조각, 각 {size(c[0])} / split: {len(s)}조각, 각 {size(s[0])}'",
    31: "a = torch.ones(3); b = a.numpy(); a.add_(1); result = str(b)",
    32: "a = torch.randn(3, 3); a = a * 3; result = str(a.requires_grad)",
    33: "x = torch.ones(3, 3, requires_grad=True); result = str(x.grad_fn)",
    34: "x = torch.ones(2, 2, requires_grad=True); z = x * x; out = z.mean(); out.backward(); result = f'{x.grad[0, 0].item()} ({x.grad!r})'",
    35: "a = torch.ones(2, 2, requires_grad=True); b = a + 2; c = b ** 2; out = c.mean(); out.backward(); result = str(a.grad.unique().item())",
    36: "a = torch.ones(2, 2, requires_grad=True); b = a + 2; c = b ** 2; out = c.mean(); out.backward(); result = str(b.grad)",
    37: "x = torch.tensor(3., requires_grad=True); y = x ** 2; y.backward(); y = x ** 2; y.backward(); result = str(x.grad.item())",
    38: "x = torch.randn(3, requires_grad=True)\nwith torch.no_grad():\n    r = (x ** 2).requires_grad\nresult = str(r)",
    41: "px = torch.tensor([0., 51., 255.]) / 255; n = (px - 0.5) / 0.5; result = ' / '.join(f'{v:.1f}' for v in n.tolist())",
    42: ("# MNIST itself is not downloaded: a dataset of 1x28x28 images (the MNIST image shape) stands in.\n"
         "ds = TensorDataset(torch.zeros(64, 1, 28, 28), torch.zeros(64, dtype=torch.long)); "
         "images, labels = next(iter(DataLoader(ds, batch_size=8, shuffle=True))); result = f'{images.shape} / {labels.shape}'"),
    43: "loader = DataLoader(TensorDataset(torch.zeros(60000, 1)), batch_size=128); last = list(loader)[-1][0]; result = f'{len(loader)}개 / {len(last)}장'",
    45: "m = nn.Linear(20, 30); output = m(torch.randn(128, 20)); result = str(output.size())",
    46: "result = f'{numel(nn.Linear(20, 30))}개'",
    47: "c = nn.Conv2d(3, 20, 5); result = f'{size(c.weight)} / {numel(c)}개'",
    48: "inputs = torch.randn(4, 3, 28, 28); layer = nn.Conv2d(3, 20, 5, 1); output = F.relu(layer(inputs)); result = str(output.shape)",
    49: "output = nn.Conv2d(1, 20, 5)(torch.randn(1, 1, 28, 28)); result = str(F.max_pool2d(output, 2, 2).shape)",
    53: SRC_MODEL_SIGMOID + "result = f'{len(list(model.children()))} / {len(list(model.modules()))}'",
    54: "m = nn.Sequential(nn.Linear(784, 128), nn.ReLU(), nn.Linear(128, 10)); result = f'{numel(m):,}개'",
    55: SRC_MODEL_SEQUENTIAL + "x = torch.randn(1, 3, 32, 32); a = model.layer1(x); b = model.layer2(a); result = f'{size(a)} / {size(b)}'",
    59: "result = str(nn.MSELoss()(torch.tensor([2., 4.]), torch.tensor([1., 1.])).item())",
    61: ("w = nn.Parameter(torch.tensor([2.0])); opt = optim.SGD([w], lr=0.1); w.grad = torch.tensor([0.5]); opt.step(); "
         "result = f'{w.item():.2f}'"),
    62: ("w = nn.Parameter(torch.zeros(1)); opt = optim.SGD([w], lr=0.1); sch = optim.lr_scheduler.StepLR(opt, step_size=10, gamma=0.1)\n"
         "for _ in range(25):\n    opt.step(); sch.step()\nresult = f\"{opt.param_groups[0]['lr']:.3g}\""),
    63: "acc = (torch.tensor([1] * 7 + [0] * 3) == 1).float().mean().item(); result = f'{acc:.1f} ({acc * 100:.0f}%)'",
    67: SRC_LINEAR_REGRESSION + "result = f'{size(model(X))} / {numel(model)}개'",
    68: ("printed = []\nfor epoch in range(100):\n    if epoch % 10 == 0:\n        printed.append(epoch + 1)\n"
         "result = ', '.join(map(str, printed))"),
    69: (SRC_NEURALNET + "x = torch.randn(1, 1, 28, 28); a = net.conv1(x); b = F.max_pool2d(F.relu(a), (2, 2)); c = net.conv2(b); d = F.max_pool2d(F.relu(c), 2); "
         "result = ' → '.join(size(t) for t in (a, b, c, d))"),
    70: SRC_NEURALNET + "result = f'{numel(net):,}개'",
    71: SRC_NEURALNET + "params = list(net.parameters()); result = f'{len(params)} / {params[0].size()}'",
    72: SRC_NEURALNET + "result = str(net(torch.randn(5, 1, 28, 28)).shape)",
    73: ("printed = []\nfor i in range(469):\n    if i % 100 == 99:\n        printed.append(i + 1)\nresult = ', '.join(map(str, printed))"),
    75: SRC_NEURALNET + "net.eval(); result = str(net.training)",
    78: "result = f'{torch.zeros(1, 28, 28).numel()}개 / {torch.zeros(3, 32, 32).numel():,}개'",
    80: "result = f'{numel(nn.Linear(3072, 512)):,}개 / {numel(nn.Conv2d(3, 32, 3))}개'",
    81: ("x = torch.tensor([[1., 2, 0], [0, 1, 3], [3, 1, 0]]).view(1, 1, 3, 3); w = torch.tensor([[1., 0, -1]] * 3).view(1, 1, 3, 3); "
         "result = f'{F.conv2d(x, w).item():g}'"),
    82: ("x = torch.tensor([[1., 2, 3, 0], [0, 1, 2, 3], [3, 0, 1, 2], [2, 3, 0, 1]]).view(1, 1, 4, 4); w = torch.tensor([[1., 0], [0, 1]]).view(1, 1, 2, 2); "
         "result = str(F.conv2d(x, w, stride=1)[0, 0].int().tolist())"),
    83: ("model = nn.Sequential(nn.Conv2d(in_channels=1, out_channels=3, kernel_size=5), nn.SiLU(), "
         "nn.Conv2d(in_channels=3, out_channels=6, kernel_size=5), nn.SiLU()); result = f'{numel(model)}개'"),
    85: "a = out_size(5, 3, 0); b = out_size(5, 3, 1); result = f'{a}×{a} / {b}×{b}'",
    86: ("pads = []\nfor k in (5, 7):\n    pads.append(next(p for p in range(5) if out_size(32, k, p) == 32))\n"
         "result = ' / '.join(map(str, pads))"),
    88: "a = out_size(224, 3, 1, 2); b = out_size(224, 3, 1, 4); result = f'{a}×{a} / {b}×{b}'",
    89: "a = out_size(7, 3, 0, 2); result = f'{a}×{a}'",
    90: "k = [40 - out_size(40, k, d=d) + 1 for k, d in ((3, 2), (5, 2), (7, 3))]; result = f'(가) {k[0]} (나) {k[1]} (다) {k[2]}'",
    91: ("o = nn.Conv2d(1, 1, (3, 5), dilation=(2, 3))(torch.zeros(1, 1, 40, 40)).shape; "
         "result = f'{40 - o[-2] + 1} × {40 - o[-1] + 1}'"),
    92: "result = f'{numel(nn.Conv2d(1, 1, 3, dilation=2))}개'",
    93: ("x = torch.tensor([[2., 0, 1, 5], [3, 8, 4, 2], [1, 6, 7, 0], [9, 4, 3, 2]]).view(1, 1, 4, 4); "
         "result = str(nn.MaxPool2d(2)(x)[0, 0].int().tolist())"),
    94: "result = size(nn.MaxPool2d(2)(torch.zeros(8, 32, 15, 15)))",
    96: "result = f'(가) {out_size(32, 5, 0, 1)} (나) {out_size(28, 3, 1, 1)} (다) {out_size(28, 5, 2, 2)}'",
    97: "result = f'(가) {out_size(64, 3, 1, 2)} (나) {out_size(13, 3, 0, 2)}'",
    98: "result = f'(가) {out_size(32, 3, 2, 1, 2)} (나) {out_size(50, 3, 0, 1, 3)}'",
    99: "result = size(nn.Conv2d(16, 33, 3, stride=2)(torch.zeros(20, 16, 50, 100)))",
    100: "result = size(nn.Conv2d(1, 1, (5, 3), stride=(1, 2), padding=(2, 1))(torch.zeros(1, 1, 40, 60)))",
    101: ("m = nn.Sequential(nn.Conv2d(3, 6, 5), nn.MaxPool2d(2), nn.Conv2d(6, 16, 5), nn.MaxPool2d(2)); o = m(torch.zeros(1, 3, 32, 32)); "
          "result = f'{size(o)} / {o[0].numel()}'"),
    102: "result = str(next(s for s in range(1, 5) if out_size(28, 3, 1, s) == 14))",
    103: "result = str(next(p for p in range(5) if out_size(32, 3, p, 1) == 32))",
    104: ("m = nn.Sequential(nn.Conv2d(1, 32, 3, padding=1), nn.Conv2d(32, 64, 3, padding=1), nn.MaxPool2d(2, 2), "
          "nn.Conv2d(64, 128, 3, padding=1), nn.MaxPool2d(2, 2)); o = m(torch.zeros(1, 1, 28, 28)); result = f'{size(o)} / {o[0].numel():,}'"),
    106: "result = size(nn.Conv2d(3, 64, 7, stride=2, padding=3)(torch.zeros(1, 3, 224, 224)))",
    107: "result = size(nn.MaxPool2d(kernel_size=3, stride=2, padding=1)(torch.zeros(1, 64, 112, 112)))",
    108: ("# LeNet-5 as in the summary table: C1 conv 5x5, S2 avg pool 2, C3 conv 5x5, S4 avg pool 2, C5 conv 5x5, 32x32 input\n"
          "x = torch.zeros(1, 1, 32, 32); sizes = []\n"
          "for layer in (nn.Conv2d(1, 6, 5), nn.AvgPool2d(2, 2), nn.Conv2d(6, 16, 5), nn.AvgPool2d(2, 2), nn.Conv2d(16, 120, 5)):\n"
          "    x = layer(x); sizes.append(x.shape[-1])\n"
          "result = ' → '.join(map(str, sizes))"),
}

CHOICE = {
    9: "v = torch.rand(1_000_000); observed = f'min {v.min().item():.6f}, max {v.max().item():.6f}'; ok = bool(v.max() < 1 and v.min() >= 0)",
    12: "e = raises(lambda: torch.randn(2).item()); observed = str(e); ok = bool(e and e.startswith('RuntimeError'))",
    17: "x = torch.randn(2, 4); observed = f'size()={x.size()}, shape={x.shape}, type={type(x.shape).__name__}'; ok = x.size() == x.shape and isinstance(x.shape, torch.Size)",
    26: "e = raises(lambda: torch.randn(4, 5).view(3, -1)); observed = str(e); ok = bool(e and e.startswith('RuntimeError'))",
    39: "x = torch.randn(3, requires_grad=True); y = x.detach(); observed = f'requires_grad={y.requires_grad}, equal={bool(x.eq(y).all())}'; ok = (not y.requires_grad) and bool(x.eq(y).all())",
    50: "s = F.softmax(torch.randn(1, 10), dim=1).sum().item(); observed = f'sum={s:.6f}'; ok = abs(s - 1) < 1e-5",
    51: "c = nn.Conv2d(1, 20, 5); e = raises(lambda: c.weight.numpy()); w = c.weight.detach().numpy(); observed = f'without detach: {e}; with detach: {w.shape}'; ok = bool(e) and w.shape == (20, 1, 5, 5)",
    56: SRC_MODEL_SEQUENTIAL + "e = raises(lambda: model(torch.randn(1, 3, 28, 28))); observed = str(e); ok = bool(e and 'mat1 and mat2' in e)",
    57: ("class Broken(nn.Module):\n    def __init__(self):\n        self.layer = nn.Linear(1, 1)\n"
         "e = raises(Broken); observed = str(e); ok = bool(e) and 'before Module.__init__' in e"),
    65: ("lin = nn.Linear(1, 1); before = lin.weight.detach().clone(); loss = lin(torch.ones(1, 1)).sum(); loss.backward(); "
         "observed = f'weight unchanged={torch.equal(before, lin.weight.detach())}, grad set={lin.weight.grad is not None}'; "
         "ok = torch.equal(before, lin.weight.detach()) and lin.weight.grad is not None"),
    66: ("lin = nn.Linear(1, 1)\nfor _ in range(2):\n    lin(torch.ones(1, 1)).sum().backward()\n"
         "observed = f'weight.grad after 2 backward() = {lin.weight.grad.item()} (1 per step)'; ok = lin.weight.grad.item() == 2.0"),
    74: (SRC_NEURALNET + "buf = io.BytesIO(); torch.save(net.state_dict(), buf); buf.seek(0); state = torch.load(buf, weights_only=True); "
         "net2 = NeuralNet(); r = net2.load_state_dict(state); observed = f'type(torch.load result)={type(state).__name__}, load_state_dict -> {r}'; "
         "ok = isinstance(state, dict) and not r.missing_keys"),
    76: ("labels_map = {0: 'T-Shirt', 1: 'Trouser', 2: 'Pullover', 3: 'Dress', 4: 'Coat', 5: 'Sandal', 6: 'Shirt', 7: 'Sneaker', 8: 'Bag', 9: 'Ankle Boot'}; "
         "out = torch.tensor([[0.1, 2.3, -1.0, 5.2, 0.4, 0.0, 1.1, 3.3, -0.5, 0.9]]); k = torch.argmax(out, dim=1).item(); "
         "observed = f'argmax={k} -> {labels_map[k]}'; ok = labels_map[k] == 'Dress'"),
    84: "c = nn.Conv2d(16, 33, 3); observed = f'weight {tuple(c.weight.shape)} = 33 filters of 16x3x3'; ok = tuple(c.weight.shape) == (33, 16, 3, 3)",
    95: "p = nn.MaxPool2d(2); o = p(torch.zeros(1, 5, 8, 8)); observed = f'params={numel(p)}, out={tuple(o.shape)}'; ok = numel(p) == 0 and o.shape[1] == 5",
    105: "e = raises(lambda: nn.Conv2d(1, 1, 7)(torch.zeros(1, 1, 5, 5))); observed = str(e); ok = bool(e and e.startswith('RuntimeError'))",
}

NUMBER_RE = re.compile(r"-?\d+(?:\.\d*)?(?:e-?\d+)?")


def normalize(text: str) -> str:
    text = str(text).replace("−", "-").replace("×", "x")
    text = re.sub(r"(?<=\d),(?=\d{3}(?!\d))", "", text)
    text = re.sub(r"torch\.Size\(\[(.*?)\]\)", r"(\1)", text)
    text = re.sub(r"\s+", "", text)
    text = text.replace(",)", ")").replace("개", "").replace("장", "")
    return NUMBER_RE.sub(lambda m: format(float(m.group()), "g"), text)


def run(code: str) -> dict:
    scope = {"torch": torch, "nn": nn, "F": F, "optim": optim, "DataLoader": DataLoader, "TensorDataset": TensorDataset,
             "math": math, "io": io, "size": size, "numel": numel, "out_size": out_size, "raises": raises}
    stdout = io.StringIO()
    with warnings.catch_warnings(record=True) as caught, contextlib.redirect_stdout(stdout):
        warnings.simplefilter("always")
        exec(code, scope)  # noqa: S102 - trusted local snippets above
    scope["_warnings"] = [str(w.message).splitlines()[0][:160] for w in caught]
    return scope


def main():
    torch.manual_seed(0)
    bank = json.loads(BANK.read_text(encoding="utf-8"))
    by_number = {q["number"]: q for q in bank["questions"]}
    results, mismatches = [], []
    for number, code in sorted({**SHORT, **CHOICE}.items()):
        q = by_number[number]
        entry = {"id": q["id"], "number": number, "kind": q["kind"], "code": code.strip()}
        try:
            scope = run(code)
        except Exception as exc:  # noqa: BLE001
            entry.update(status="error", error=f"{type(exc).__name__}: {exc}")
            mismatches.append(entry)
            results.append(entry)
            continue
        if number in SHORT:
            expected = q["answerText"]
            actual = scope["result"]
            same = normalize(actual) == normalize(expected)
            entry.update(expected=expected, actual=actual, status="match" if same else "mismatch")
        else:
            entry.update(expectedOption=q["answer"], observed=scope["observed"], status="match" if scope["ok"] else "mismatch")
        if scope["_warnings"]:
            entry["warnings"] = scope["_warnings"]
        if entry["status"] != "match":
            mismatches.append(entry)
        results.append(entry)

    not_run = [q["id"] for q in bank["questions"] if q["number"] not in SHORT and q["number"] not in CHOICE]
    summary = {
        "torch": torch.__version__,
        "python": sys.version.split()[0],
        "checked": len(results),
        "match": sum(1 for r in results if r["status"] == "match"),
        "mismatch": [r["id"] for r in mismatches],
        "notRun": not_run,
        "notRunReason": "concept questions without runnable behavior, or behavior needing a GPU (q013) or uninitialized memory (q005)",
    }
    OUT.write_text(json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    for m in mismatches:
        print("---", m["id"], m.get("expected", m.get("expectedOption")), "| actual:", m.get("actual", m.get("observed", m.get("error"))))


if __name__ == "__main__":
    main()
