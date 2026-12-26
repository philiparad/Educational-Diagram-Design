/* Studio templates derived from reviewed V2 Gallery examples. */
window.EducationalStudioTemplates = [
  {
    "type": "array",
    "data": "[17,8,23,4,12]",
    "mode": "search",
    "target": "23",
    "lang": "he",
    "title": "חיפוש לינארי"
  },
  {
    "type": "binary-tree",
    "data": "{\"value\":8,\"left\":{\"value\":4,\"right\":{\"value\":6}},\"right\":{\"value\":12,\"left\":{\"value\":10}}}",
    "mode": "traversal",
    "order": "inorder",
    "lang": "he",
    "title": "סריקה בסדר תוכי"
  },
  {
    "type": "probability-tree",
    "data": "{\"label\":\"Start\",\"children\":[{\"label\":\"A\",\"p\":0.6,\"children\":[{\"label\":\"B\",\"p\":0.7},{\"label\":\"C\",\"p\":0.3}]},{\"label\":\"D\",\"p\":0.4}]}",
    "lang": "he",
    "title": "הסתברות מותנית"
  },
  {
    "type": "linked",
    "data": "{\"values\":[12,7,9],\"references\":{\"first\":0,\"second\":1}}",
    "lang": "he",
    "title": "שרשרת חוליות"
  },
  {
    "type": "queue",
    "data": "[10,20,30]",
    "mode": "operations",
    "operations": "[{\"op\":\"Insert\",\"value\":40},{\"op\":\"Remove\"},{\"op\":\"Head\"}]",
    "lang": "he",
    "title": "תור"
  },
  {
    "type": "stack",
    "data": "[10,20,30]",
    "mode": "operations",
    "operations": "[{\"op\":\"Push\",\"value\":40},{\"op\":\"Pop\"},{\"op\":\"Peek\"}]",
    "lang": "he",
    "title": "מחסנית"
  },
  {
    "type": "recursion",
    "data": "{\"kind\":\"factorial\",\"n\":4}",
    "lang": "he",
    "title": "מחסנית קריאות — עצרת"
  },
  {
    "type": "automata",
    "mode": "simulation",
    "word": "101",
    "data": "{\"states\":[\"q0\",\"q1\"],\"start\":\"q0\",\"accept\":[\"q1\"],\"edges\":[[\"q0\",\"q0\",\"0\"],[\"q0\",\"q1\",\"1\"],[\"q1\",\"q0\",\"0\"],[\"q1\",\"q1\",\"1\"]]}",
    "lang": "he",
    "title": "אוטומט סופי"
  },
  {
    "type": "uml",
    "data": "{\"classes\":[{\"name\":\"Shape\",\"fields\":[],\"methods\":[\"+ Area(): double\"]},{\"name\":\"Circle\",\"fields\":[\"- radius: double\"],\"methods\":[\"+ Area(): double\"]},{\"name\":\"Rectangle\",\"fields\":[\"- width: double\",\"- height: double\"],\"methods\":[\"+ Area(): double\"]}],\"relations\":[{\"child\":\"Circle\",\"parent\":\"Shape\"},{\"child\":\"Rectangle\",\"parent\":\"Shape\"}]}",
    "lang": "he",
    "title": "תרשים מחלקות"
  },
  {
    "type": "flowchart",
    "lang": "he",
    "title": "בדיקת זוגיות",
    "data": "{\"nodes\":[{\"id\":\"s\",\"label\":\"Start\",\"kind\":\"start\",\"row\":0,\"col\":1},{\"id\":\"r\",\"label\":\"Read x\",\"kind\":\"io\",\"row\":1,\"col\":1},{\"id\":\"d\",\"label\":\"x % 2 == 0\",\"kind\":\"decision\",\"row\":2,\"col\":1},{\"id\":\"a\",\"label\":\"Print Even\",\"kind\":\"process\",\"row\":3,\"col\":0},{\"id\":\"b\",\"label\":\"Print Odd\",\"kind\":\"process\",\"row\":3,\"col\":2},{\"id\":\"e\",\"label\":\"End\",\"kind\":\"end\",\"row\":4,\"col\":1}],\"edges\":[{\"from\":\"s\",\"to\":\"r\"},{\"from\":\"r\",\"to\":\"d\"},{\"from\":\"d\",\"to\":\"a\",\"label\":\"True\"},{\"from\":\"d\",\"to\":\"b\",\"label\":\"False\"},{\"from\":\"a\",\"to\":\"e\"},{\"from\":\"b\",\"to\":\"e\"}]}"
  },
  {
    "type": "scatter",
    "lang": "he",
    "title": "ציונים ושעות לימוד",
    "data": "{\"points\":[[55,2],[60,3],[65,2.5],[68,4],[70,3.5],[75,5],[80,4.5],[85,6],[90,5.5],[95,7]],\"xLabel\":\"ציון במתמטיקה\",\"yLabel\":\"שעות לימוד\"}"
  },
  {
    "type": "bar-chart",
    "lang": "he",
    "title": "התפלגות שכיחויות",
    "data": "{\"items\":[{\"label\":\"1\",\"value\":5},{\"label\":\"2\",\"value\":12},{\"label\":\"3\",\"value\":18},{\"label\":\"4\",\"value\":9},{\"label\":\"5\",\"value\":6}]}",
    "active-id": "2"
  },
  {"type":"linked-graph","title":"חוליה משותפת","lang":"he","data":"{\"nodes\":[{\"id\":\"A\",\"value\":12,\"next\":\"C\",\"row\":0,\"col\":0},{\"id\":\"B\",\"value\":7,\"next\":\"C\",\"row\":1,\"col\":0},{\"id\":\"C\",\"value\":9,\"next\":null,\"row\":0,\"col\":1}],\"references\":{\"first\":\"A\",\"second\":\"B\"}}"},
  {"type":"multi-queue","title":"שני תורים","lang":"he","data":"{\"queues\":[{\"name\":\"q\",\"values\":[2,4,6]},{\"name\":\"temp\",\"values\":[]}]}"},
  {"type":"trace-table","title":"טבלת מעקב לתלמיד","lang":"he","data":"{\"columns\":[\"Operation\",\"Queue state\",\"Return\"],\"rows\":[[\"Head()\",null,null],[\"Remove()\",null,null],[\"Insert(6)\",null,null],[\"Head()\",null,null]]}"},
  {"type":"recursion-tree","lang":"he","title":"עץ קריאות רקורסיביות","data":"{\"call\":\"Fib(3)\",\"result\":2,\"children\":[{\"call\":\"Fib(2)\",\"result\":1,\"children\":[{\"call\":\"Fib(1)\",\"result\":1},{\"call\":\"Fib(0)\",\"result\":0}]},{\"call\":\"Fib(1)\",\"result\":1}]}"},
  {"type": "sequence", "title": "קריאות בין אובייקטים", "lang": "he", "mode": "steps", "data": "{\"participants\":[\"Main\",\"Order\",\"Item\"],\"messages\":[{\"from\":\"Main\",\"to\":\"Order\",\"label\":\"GetTotal()\",\"kind\":\"call\"},{\"from\":\"Order\",\"to\":\"Item\",\"label\":\"GetPrice()\",\"kind\":\"call\"},{\"from\":\"Item\",\"to\":\"Order\",\"label\":\"25\",\"kind\":\"return\"},{\"from\":\"Order\",\"to\":\"Main\",\"label\":\"25\",\"kind\":\"return\"}]}"},
  {"type": "layers", "title": "הסבר אלגוריתם בשכבות", "lang": "he", "mode": "steps", "data": "{\"layers\":[{\"title\":\"המטרה\",\"lines\":[\"FindMax(a)\"]},{\"title\":\"אתחול ומעבר\",\"lines\":[\"int max = a[0];\",\"for (int i = 1; i < a.length; i++)\"]},{\"title\":\"עדכון והחזרה\",\"lines\":[\"if (a[i] > max) max = a[i];\",\"return max;\"]}]}"},
  {"type": "heatmap", "title": "מפת חום של ביקורים במטריצה", "lang": "he", "data": "{\"rows\":[\"0\",\"1\",\"2\"],\"columns\":[\"0\",\"1\",\"2\",\"3\"],\"values\":[[0,1,2,3],[1,2,3,4],[2,3,4,5]],\"min\":0,\"max\":5}"},
  {"type": "data-flow", "title": "זרימת נתונים באלגוריתם", "lang": "he", "data": "{\"nodes\":[{\"id\":\"in\",\"label\":\"קלט: מערך\",\"kind\":\"source\",\"stage\":0,\"lane\":0},{\"id\":\"filter\",\"label\":\"סינון ערכים\",\"kind\":\"process\",\"stage\":1,\"lane\":0},{\"id\":\"out\",\"label\":\"פלט: מערך מסונן\",\"kind\":\"sink\",\"stage\":2,\"lane\":0}],\"edges\":[{\"from\":\"in\",\"to\":\"filter\",\"label\":\"מערך מקורי\"},{\"from\":\"filter\",\"to\":\"out\",\"label\":\"ערכים מתאימים\"}]}"}
];
