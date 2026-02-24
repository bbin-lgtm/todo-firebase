(function () {
  "use strict";

  var firebaseConfig = {
    apiKey: "AIzaSyCW4YY7UoefLMvTculJz9wd9ItaAYFGhu0",
    authDomain: "todo-backend-ab4bf.firebaseapp.com",
    projectId: "todo-backend-ab4bf",
    storageBucket: "todo-backend-ab4bf.firebasestorage.app",
    messagingSenderId: "142712384478",
    appId: "1:142712384478:web:bbb09027a474fa64b3cb4f",
    databaseURL: "https://todo-backend-ab4bf-default-rtdb.firebaseio.com",
  };

  var app;
  var db;
  var todos = [];
  var currentFilter = "all";
  var todoInput, addBtn, todoList, filterButtons, todoCount, clearCompletedBtn;
  var TODOS_COLLECTION = "todos";

  function initApp() {
    console.log("🚀 앱 초기화 시작...");

    todoInput = document.getElementById("todoInput");
    addBtn = document.getElementById("addBtn");
    todoList = document.getElementById("todoList");
    filterButtons = document.querySelectorAll(".filter-btn");
    todoCount = document.getElementById("todoCount");
    clearCompletedBtn = document.getElementById("clearCompleted");

    if (!todoInput || !addBtn || !todoList || !todoCount || !clearCompletedBtn) {
      console.error("❌ DOM 요소를 찾을 수 없습니다.");
      alert("페이지 요소를 찾을 수 없습니다.");
      return;
    }

    addBtn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      addTodo();
    });
    todoInput.addEventListener("keypress", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        addTodo();
      }
    });
    filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setFilter(btn.getAttribute("data-filter"));
      });
    });
    clearCompletedBtn.addEventListener("click", clearCompleted);

    if (typeof firebase === "undefined") {
      console.error("❌ Firebase SDK가 로드되지 않았습니다.");
      alert("Firebase SDK가 로드되지 않았습니다. 인터넷 연결을 확인해주세요.");
      todoList.innerHTML =
        '<li class="empty-state">❌ Firebase SDK 로드 실패<br><br>인터넷 연결을 확인해주세요.</li>';
      return;
    }

    try {
      app = firebase.initializeApp(firebaseConfig);
      db = firebase.firestore();
      console.log("✅ Firebase 초기화 성공");
      console.log("프로젝트 ID:", firebaseConfig.projectId);
      subscribeTodos();
    } catch (e) {
      console.error("❌ Firebase 초기화 실패:", e);
      console.error("오류 상세:", {
        message: e.message,
        code: e.code,
        stack: e.stack,
      });
      alert("Firebase 초기화 실패: " + (e.message || e) + "\n\n콘솔을 확인해주세요.");
      todoList.innerHTML =
        '<li class="empty-state">❌ Firebase 초기화 실패<br><br>오류: ' +
        (e.message || e) +
        "</li>";
    }
  }

  function subscribeTodos() {
    if (!db || !todoList) {
      console.error("❌ DB 또는 todoList가 없습니다.", { db: db, todoList: todoList });
      todoList.innerHTML =
        '<li class="empty-state">❌ Firestore 연결 실패<br><br>DB가 초기화되지 않았습니다.</li>';
      return;
    }

    console.log("📡 Firestore 실시간 구독 시작...");
    todoList.innerHTML = '<li class="empty-state">📡 Firebase 연결 중...</li>';

    db.collection(TODOS_COLLECTION)
      .onSnapshot(
        function (snapshot) {
          console.log("✅ Firestore 데이터 수신:", snapshot.size, "개");
          todos = [];
          snapshot.forEach(function (docSnap) {
            var data = docSnap.data();
            todos.push({
              id: docSnap.id,
              text: data.text || "",
              completed: data.completed || false,
              createdAt:
                data.createdAt && data.createdAt.toDate
                  ? data.createdAt.toDate().toISOString()
                  : new Date().toISOString(),
            });
          });
          todos.sort(function (a, b) {
            return new Date(b.createdAt) - new Date(a.createdAt);
          });
          renderTodos();
        },
        function (error) {
          console.error("❌ Firestore 구독 오류:", error);
          console.error("오류 상세:", {
            code: error.code,
            message: error.message,
            stack: error.stack,
          });
          var msg = error && error.message ? error.message : "알 수 없는 오류";
          var code = error && error.code ? error.code : "";
          var helpText = "";

          if (code === "permission-denied") {
            if (msg.indexOf("has not been used") !== -1 || msg.indexOf("disabled") !== -1) {
              helpText =
                '<br><br><strong>🔧 해결 방법:</strong><br>' +
                '1. <a href="https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=todo-backend-ab4bf" target="_blank" style="color: #667eea; text-decoration: underline;">Firestore API 활성화하기</a><br>' +
                '2. 또는 <a href="https://console.firebase.google.com/project/todo-backend-ab4bf/firestore" target="_blank" style="color: #667eea; text-decoration: underline;">Firebase Console에서 Firestore 데이터베이스 생성</a><br>' +
                '3. 활성화 후 몇 분 기다린 후 페이지를 새로고침하세요.';
            } else {
              helpText =
                "<br><br>💡 Firestore 보안 규칙을 확인해주세요. 테스트 모드로 설정되어 있는지 확인하세요.";
            }
          } else if (code === "unavailable") {
            helpText = "<br><br>💡 인터넷 연결을 확인해주세요.";
          }

          todoList.innerHTML =
            '<li class="empty-state">❌ Firebase 연결 오류<br><br>오류: ' +
            msg +
            (code ? "<br>코드: " + code : "") +
            helpText +
            "</li>";
        }
      );
  }

  var isAdding = false;

  function addTodo() {
    if (isAdding) {
      console.log("⚠️ 이미 추가 중입니다...");
      return;
    }
    if (!todoInput) {
      console.error("❌ todoInput이 없습니다.");
      return;
    }
    if (!db) {
      console.error("❌ Firestore DB가 초기화되지 않았습니다.");
      alert("Firestore 연결이 없습니다. 페이지를 새로고침해주세요.");
      return;
    }

    var text = (todoInput.value || "").trim();
    if (!text) {
      alert("할일을 입력해주세요!");
      return;
    }

    isAdding = true;
    addBtn.disabled = true;
    addBtn.textContent = "추가 중...";

    console.log("할일 추가 시도:", text);

    db.collection(TODOS_COLLECTION)
      .add({
        text: text,
        completed: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      })
      .then(function (docRef) {
        console.log("✅ 할일 추가 성공! 문서 ID:", docRef.id);
        todoInput.value = "";
        todoInput.focus();
        addBtn.textContent = "✓ 추가됨";
        setTimeout(function () {
          addBtn.textContent = "추가";
          addBtn.disabled = false;
          isAdding = false;
        }, 800);
      })
      .catch(function (error) {
        console.error("❌ 할일 추가 실패:", error);
        console.error("오류 상세:", {
          code: error.code,
          message: error.message,
          stack: error.stack,
        });
        var errorMsg = error.message || error.code || "알 수 없는 오류";
        var fullMsg = "추가 실패: " + errorMsg;

        if (error.code === "permission-denied") {
          if (
            errorMsg.indexOf("has not been used") !== -1 ||
            errorMsg.indexOf("disabled") !== -1
          ) {
            fullMsg +=
              "\n\n🔧 Firestore API가 활성화되지 않았습니다.\n\n" +
              "해결 방법:\n" +
              "1. Firebase Console에서 Firestore 데이터베이스를 생성하세요:\n" +
              "   https://console.firebase.google.com/project/todo-backend-ab4bf/firestore\n\n" +
              "2. 또는 Google Cloud Console에서 Firestore API를 활성화하세요:\n" +
              "   https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=todo-backend-ab4bf\n\n" +
              "3. 활성화 후 몇 분 기다린 후 다시 시도하세요.";
          } else {
            fullMsg +=
              "\n\nFirestore 보안 규칙을 확인해주세요. 테스트 모드로 설정되어 있는지 확인하세요.";
          }
        } else if (error.code === "unavailable") {
          fullMsg += "\n\n인터넷 연결을 확인해주세요.";
        }

        alert(fullMsg);
        addBtn.textContent = "추가";
        addBtn.disabled = false;
        isAdding = false;
      });
  }

  function deleteTodo(id) {
    if (!db) {
      console.error("❌ Firestore DB가 초기화되지 않았습니다.");
      alert("Firestore 연결이 없습니다.");
      return;
    }
    console.log("할일 삭제 시도:", id);
    db.collection(TODOS_COLLECTION)
      .doc(id)
      .delete()
      .then(function () {
        console.log("✅ 할일 삭제 성공:", id);
      })
      .catch(function (error) {
        console.error("❌ 할일 삭제 실패:", error);
        console.error("오류 상세:", {
          code: error.code,
          message: error.message,
        });
        alert("삭제 실패: " + (error.message || error));
      });
  }

  function toggleTodo(id) {
    if (!db) {
      console.error("❌ Firestore DB가 초기화되지 않았습니다.");
      alert("Firestore 연결이 없습니다.");
      return;
    }
    var todo = todos.filter(function (t) {
      return t.id === id;
    })[0];
    if (!todo) {
      console.error("❌ 할일을 찾을 수 없습니다:", id);
      return;
    }

    console.log("할일 상태 변경 시도:", id, "현재:", todo.completed);
    db.collection(TODOS_COLLECTION)
      .doc(id)
      .update({ completed: !todo.completed })
      .then(function () {
        console.log("✅ 할일 상태 변경 성공:", id);
      })
      .catch(function (error) {
        console.error("❌ 상태 변경 실패:", error);
        console.error("오류 상세:", {
          code: error.code,
          message: error.message,
        });
        alert("상태 변경 실패: " + (error.message || error));
      });
  }

  function editTodo(id, newText, callback) {
    if (!(newText && newText.trim())) {
      alert("할일 내용을 입력해주세요!");
      if (callback) callback(false);
      return;
    }
    if (!db) {
      console.error("❌ Firestore DB가 초기화되지 않았습니다.");
      alert("Firestore 연결이 없습니다.");
      if (callback) callback(false);
      return;
    }

    var todo = todos.filter(function (t) {
      return t.id === id;
    })[0];
    if (!todo) {
      console.error("❌ 할일을 찾을 수 없습니다:", id);
      if (callback) callback(false);
      return;
    }

    console.log("할일 수정 시도:", id, "새 텍스트:", newText);
    db.collection(TODOS_COLLECTION)
      .doc(id)
      .update({ text: newText.trim() })
      .then(function () {
        console.log("✅ 할일 수정 성공:", id);
        if (callback) callback(true);
      })
      .catch(function (error) {
        console.error("❌ 할일 수정 실패:", error);
        console.error("오류 상세:", {
          code: error.code,
          message: error.message,
        });
        alert("수정 실패: " + (error.message || error));
        if (callback) callback(false);
      });
  }

  function getFilteredTodos() {
    if (currentFilter === "active") {
      return todos.filter(function (t) {
        return !t.completed;
      });
    }
    if (currentFilter === "completed") {
      return todos.filter(function (t) {
        return t.completed;
      });
    }
    return todos;
  }

  function escapeHtml(text) {
    var div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function renderTodos() {
    var filtered = getFilteredTodos();
    if (filtered.length === 0) {
      todoList.innerHTML =
        todos.length === 0
          ? '<li class="empty-state">할일이 없습니다. 새로운 할일을 추가해보세요! ✨</li>'
          : '<li class="empty-state">해당 조건의 할일이 없습니다.</li>';
    } else {
      todoList.innerHTML = filtered
        .map(function (todo) {
          return (
            '<li class="todo-item ' +
            (todo.completed ? "completed" : "") +
            '" data-id="' +
            todo.id +
            '">' +
            '<input type="checkbox" class="todo-checkbox" ' +
            (todo.completed ? 'checked' : "") +
            ' onchange="window.toggleTodo(\'' +
            todo.id.replace(/'/g, "\\'") +
            '\')">' +
            '<span class="todo-text" id="text-' +
            todo.id +
            '">' +
            escapeHtml(todo.text) +
            "</span>" +
            '<div class="todo-actions">' +
            '<button class="edit-btn" type="button" onclick="window.startEdit(\'' +
            todo.id.replace(/'/g, "\\'") +
            '\')">수정</button>' +
            '<button class="delete-btn" type="button" onclick="window.deleteTodo(\'' +
            todo.id.replace(/'/g, "\\'") +
            '\')">삭제</button>' +
            "</div>" +
            "</li>"
          );
        })
        .join("");
    }
    var total = todos.length;
    var active = todos.filter(function (t) {
      return !t.completed;
    }).length;
    var completed = total - active;
    todoCount.textContent =
      "전체: " + total + "개 | 진행중: " + active + "개 | 완료: " + completed + "개";
  }

  function startEdit(id) {
    var todo = todos.filter(function (t) {
      return t.id === id;
    })[0];
    if (!todo) return;
    var textEl = document.getElementById("text-" + id);
    var currentText = todo.text;
    var input = document.createElement("input");
    input.type = "text";
    input.value = currentText;
    input.className = "todo-text editing";
    input.style.flex = "1";

    function saveEdit() {
      var newText = (input.value || "").trim();
      if (newText !== currentText) {
        editTodo(id, newText, function (ok) {
          if (ok) renderTodos();
        });
      } else {
        renderTodos();
      }
    }

    input.addEventListener("blur", saveEdit);
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        saveEdit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        renderTodos();
      }
    });
    textEl.parentNode.replaceChild(input, textEl);
    input.focus();
    input.select();
  }

  function clearCompleted() {
    var toDelete = todos.filter(function (t) {
      return t.completed;
    });
    if (toDelete.length === 0) {
      alert("완료된 항목이 없습니다.");
      return;
    }
    if (!confirm("완료된 항목 " + toDelete.length + "개를 삭제하시겠습니까?")) return;

    if (!db) {
      console.error("❌ Firestore DB가 초기화되지 않았습니다.");
      alert("Firestore 연결이 없습니다.");
      return;
    }

    console.log("완료된 항목 삭제 시도:", toDelete.length, "개");
    var batch = db.batch();
    toDelete.forEach(function (todo) {
      batch.delete(db.collection(TODOS_COLLECTION).doc(todo.id));
    });
    batch
      .commit()
      .then(function () {
        console.log("✅ 완료된 항목 삭제 성공");
      })
      .catch(function (error) {
        console.error("❌ 완료된 항목 삭제 실패:", error);
        console.error("오류 상세:", {
          code: error.code,
          message: error.message,
        });
        alert("삭제 실패: " + (error.message || error));
      });
  }

  function setFilter(filter) {
    currentFilter = filter;
    filterButtons.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-filter") === filter);
    });
    renderTodos();
  }

  window.addTodo = addTodo;
  window.toggleTodo = toggleTodo;
  window.deleteTodo = deleteTodo;
  window.startEdit = startEdit;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initApp);
  } else {
    initApp();
  }
})();
