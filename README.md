# jelly-character

젤리 질감의 움직이는 캐릭터입니다. 태그 한 줄로 그 자리에 캐릭터를 그립니다. 잡아끌면 살짝 늘어났다가 돌아옵니다.

```html
<div style="color:#276bbd"><script src="character.js?body=drop&wear=crown&glasses=round"></script></div>
```

| 이름 | 값 |
|---|---|
| `body` | `comma` `bean` `square` `dome` `drop` `triangle` `stone` `egg` |
| `wear` | `beanie` `beret` `cap` `crown` `headphones` `bowtie` `none` |
| `glasses` | `round` `square` `sunglasses` `monocle` `none` |
| `look` | `left` `right`. 커서가 없을 때 보는 쪽 |
| `size` | 가로 · 세로 픽셀. 기본 84 |

몸 색은 둘레의 글자색을 따릅니다. WebGL 이 안 되는 화면에서는 옅은 단색으로 그립니다.
