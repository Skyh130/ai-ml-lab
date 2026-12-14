# AI 실험 노트

고등학교 인공지능기초 수업용 웹앱입니다. 학생들이 3차시 동안 여섯 가지 실험을 하면서 기계학습과 딥러닝의 원리를 직접 조작해 봅니다.

- 설치, 로그인, 서버가 없습니다. 브라우저에서 HTML 파일을 열기만 하면 됩니다.
- 개인정보를 받지 않습니다. 모든 계산은 학생 기기 안에서 이뤄지고, 미션 기록은 그 브라우저의 localStorage에만 저장됩니다.
- 외부 CDN을 쓰지 않습니다. 글꼴과 모델 파일이 저장소에 들어 있어서 학교 네트워크가 외부 사이트를 막아도 동작합니다.

## 수업 구성

| 차시 | 실험 | 파일 | 핵심 개념 |
|---|---|---|---|
| 1 | 스팸 문자, 누가 규칙을 정할까? | `lab1-rules.html` | 기계학습, 학습, 정확도, 일반화 |
| 1 | 공부 시간으로 점수를 예측하는 직선 | `lab2-regression.html` | 선형 회귀, 손실, 경사하강법, 학습률 |
| 2 | 가까운 이웃에게 묻기 | `lab3-knn.html` | 지도학습, 분류, k-최근접 이웃, 하이퍼파라미터 |
| 2 | 축제 간식 부스는 어디에 둘까? | `lab4-kmeans.html` | 비지도학습, 군집, k-평균 |
| 3 | 뉴런 하나에서 신경망까지 | `lab5-neural.html` | 인공 뉴런, XOR, 은닉층, 딥러닝, 과대적합 |
| 3 | 내 손글씨를 알아보는 신경망 | `lab6-digits.html` | 이미지 인식, 확률, 학습 데이터의 한계 |

`worksheet.html`은 각 실험의 ‘생각해 보기’ 질문을 모은 인쇄용 활동지입니다.

## 수업 중 쓰는 기능

- **교사 모드**(상단 버튼): 각 실험 페이지에 수업 흐름, 예상 시간, 지도 포인트가 나타납니다.
- **큰 화면**(상단 버튼): 빔프로젝터용으로 글자와 화면 요소를 키웁니다.
- **미션**: 실험마다 3~6개의 도전 과제가 있고, 달성하면 형광펜 표시가 됩니다. 첫 화면에서 진행 상황을 볼 수 있고 ‘미션 기록 지우기’로 초기화합니다.

## 배포

정적 파일뿐이라 Netlify, GitHub Pages 어디든 그대로 올리면 됩니다. Netlify에서는 이 저장소를 연결하고 빌드 명령 없이 배포 폴더를 저장소 루트(`/`)로 지정하세요.

컴퓨터에서 바로 열어 볼 때는 `index.html`을 더블클릭해도 됩니다.

## 폴더 구조

```
index.html               첫 화면 (실험 목록, 미션 진행 상황)
lab1-rules.html …        실험 페이지 6개
worksheet.html           인쇄용 활동지
assets/css/main.css      공통 디자인
assets/js/common.js      공통 도구 (모눈종이 그래프, 미션 기록, 화면 설정)
assets/js/nn.js          라이브러리 없이 짠 작은 신경망 (실험 5와 첫 화면)
assets/js/lab*.js        실험별 동작
assets/model/digits.js   손글씨 숫자 인식 모델 가중치
assets/model/train.py    위 모델을 만든 학습 코드 (numpy)
assets/fonts/            Pretendard, Black Han Sans (SIL Open Font License)
```

## 손글씨 숫자 모델

784 → 128 → 64 → 10 구조의 다층 퍼셉트론입니다. MNIST 학습 데이터 6만 장에 회전, 기울임, 이동, 굵기 변화를 섞어 20번 학습했고, MNIST 시험 데이터 1만 장에서 98.8%를 맞힙니다. 가중치는 8비트로 압축해 약 150KB입니다.

다시 학습하려면 MNIST 파일 4개(`train-images-idx3-ubyte.gz` 등)를 한 폴더에 받아 두고 실행합니다. 결과로 나오는 JSON을 `window.DIGITS_MODEL = …;` 형태로 감싸 `assets/model/digits.js`에 저장하면 됩니다.

```bash
python3 assets/model/train.py <MNIST 폴더> model.json
```

## 글꼴 라이선스

- Pretendard: Copyright (c) 2021 Kil Hyung-jin, SIL Open Font License 1.1
- Black Han Sans: Copyright 2015 The Black Han Sans Project Authors, SIL Open Font License 1.1 (`assets/fonts/black-han-sans/LICENSE`)
