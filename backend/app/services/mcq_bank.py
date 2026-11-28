"""
CareerPilot AI - Verified Technical MCQ Question Bank & Engine
Strictly reviewed question inventory for technical assessments across 10 job tracks.
Every question contains exactly 4 distinct options (A, B, C, D), 1 deterministic correct answer,
and a verified technical explanation.
"""

from typing import Dict, List, Any, Optional

VERIFIED_MCQ_BANK: List[Dict[str, Any]] = [
    # =========================================================================
    # JAVA DEVELOPER
    # =========================================================================
    {
        "id": "java_oop_001",
        "role": "Java Developer",
        "topic": "OOP Concepts",
        "difficulty": "beginner",
        "question": "Which concept allows a subclass to provide a specific implementation of a method that is already defined in its superclass?",
        "options": {
            "A": "Encapsulation",
            "B": "Method Overriding",
            "C": "Method Overloading",
            "D": "Abstraction"
        },
        "correct_answer": "B",
        "explanation": "Method Overriding is runtime polymorphism where a subclass provides its own specific implementation of an inherited method with identical signature."
    },
    {
        "id": "java_oop_002",
        "role": "Java Developer",
        "topic": "OOP Concepts",
        "difficulty": "intermediate",
        "question": "What will be the output of the following Java snippet?\n\n```java\nclass Parent {\n    void show() { System.out.print(\"Parent \"); }\n}\nclass Child extends Parent {\n    void show() { System.out.print(\"Child \"); }\n}\npublic class Main {\n    public static void main(String[] args) {\n        Parent p = new Child();\n        p.show();\n    }\n}\n```",
        "options": {
            "A": "Parent",
            "B": "Child",
            "C": "Parent Child",
            "D": "Compilation Error"
        },
        "correct_answer": "B",
        "explanation": "In Java, instance methods are overridden based on runtime object type, not the reference type (Dynamic Method Dispatch). Since the object is `new Child()`, `Child.show()` is executed."
    },
    {
        "id": "java_col_001",
        "role": "Java Developer",
        "topic": "Collections Framework",
        "difficulty": "intermediate",
        "question": "Which Collection implementation guarantees O(1) time complexity for `add`, `remove`, and `contains` operations in average-case scenarios?",
        "options": {
            "A": "ArrayList",
            "B": "TreeSet",
            "C": "HashSet",
            "D": "LinkedList"
        },
        "correct_answer": "C",
        "explanation": "HashSet is backed by a HashMap and provides constant time O(1) performance for basic operations assuming the hash function disperses elements properly across buckets."
    },
    {
        "id": "java_thr_001",
        "role": "Java Developer",
        "topic": "Multithreading",
        "difficulty": "advanced",
        "question": "What is the primary effect of marking a field `volatile` in Java?",
        "options": {
            "A": "It locks the field so only one thread can modify it at a time",
            "B": "It guarantees atomic increments (e.g. volatileCount++)",
            "C": "It guarantees visibility of changes across threads by flushing CPU cache to main memory",
            "D": "It prevents the object from being garbage-collected"
        },
        "correct_answer": "C",
        "explanation": "The `volatile` keyword ensures happens-before visibility: reads and writes go directly to main memory rather than thread-local CPU registers. It does NOT make compound operations like `count++` atomic."
    },
    {
        "id": "java_exc_001",
        "role": "Java Developer",
        "topic": "Exception Handling",
        "difficulty": "beginner",
        "question": "Which block is GUARANTEED to execute whether an exception is thrown and handled or not (except during `System.exit(0)`)?",
        "options": {
            "A": "try",
            "B": "catch",
            "C": "finally",
            "D": "throws"
        },
        "correct_answer": "C",
        "explanation": "The `finally` block always executes when the try block exits, allowing deterministic cleanup of resources like database connections and file streams."
    },

    # =========================================================================
    # SOFTWARE ENGINEER & CS FUNDAMENTALS
    # =========================================================================
    {
        "id": "swe_dsa_001",
        "role": "Software Engineer",
        "topic": "Data Structures",
        "difficulty": "beginner",
        "question": "What is the worst-case time complexity of searching for an element in a balanced Binary Search Tree (AVL or Red-Black Tree) containing N nodes?",
        "options": {
            "A": "O(1)",
            "B": "O(N)",
            "C": "O(log N)",
            "D": "O(N log N)"
        },
        "correct_answer": "C",
        "explanation": "Because balanced binary trees maintain tree height bounded by O(log N), binary search requires at most O(log N) comparisons even in the worst case."
    },
    {
        "id": "swe_algo_001",
        "role": "Software Engineer",
        "topic": "Algorithms",
        "difficulty": "intermediate",
        "question": "Which sorting algorithm maintains a guaranteed O(N log N) worst-case time complexity while also being stable?",
        "options": {
            "A": "Quick Sort",
            "B": "Merge Sort",
            "C": "Heap Sort",
            "D": "Selection Sort"
        },
        "correct_answer": "B",
        "explanation": "Merge Sort always divides arrays recursively in half and merges them in linear time, guaranteeing O(N log N) worst-case time while preserving relative ordering of equal keys (stable)."
    },
    {
        "id": "swe_os_001",
        "role": "Software Engineer",
        "topic": "Operating Systems",
        "difficulty": "intermediate",
        "question": "Which of the following is NOT a necessary condition for a deadlock to occur in an operating system (Coffman conditions)?",
        "options": {
            "A": "Mutual Exclusion",
            "B": "Hold and Wait",
            "C": "Preemption of Resources",
            "D": "Circular Wait"
        },
        "correct_answer": "C",
        "explanation": "The four Coffman conditions are: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. 'Preemption of Resources' breaks deadlocks; 'No Preemption' is the necessary condition."
    },
    {
        "id": "swe_dbms_001",
        "role": "Software Engineer",
        "topic": "DBMS & SQL",
        "difficulty": "beginner",
        "question": "In relational databases, which SQL constraint guarantees that a column cannot store duplicate values and cannot be NULL?",
        "options": {
            "A": "UNIQUE",
            "B": "FOREIGN KEY",
            "C": "PRIMARY KEY",
            "D": "CHECK"
        },
        "correct_answer": "C",
        "explanation": "A PRIMARY KEY uniquely identifies each tuple in a table; it combines UNIQUE and NOT NULL constraints automatically."
    },
    {
        "id": "swe_net_001",
        "role": "Software Engineer",
        "topic": "Computer Networks",
        "difficulty": "advanced",
        "question": "During a TCP three-way handshake, what flags are sent across the three packets by the client and server?",
        "options": {
            "A": "ACK -> SYN -> SYN-ACK",
            "B": "SYN -> SYN-ACK -> ACK",
            "C": "FIN -> ACK -> FIN-ACK",
            "D": "SYN -> ACK -> DATA"
        },
        "correct_answer": "B",
        "explanation": "TCP connection establishment starts with Client sending SYN, Server replying with SYN-ACK, and Client acknowledging with ACK."
    },

    # =========================================================================
    # MACHINE LEARNING ENGINEER & DATA SCIENTIST
    # =========================================================================
    {
        "id": "ml_eval_001",
        "role": "Machine Learning Engineer",
        "topic": "Model Evaluation",
        "difficulty": "beginner",
        "question": "In a medical diagnosis task where failing to detect a disease (false negative) is critical, which metric should be prioritized?",
        "options": {
            "A": "Precision",
            "B": "Recall (Sensitivity)",
            "C": "Accuracy",
            "D": "Specificity"
        },
        "correct_answer": "B",
        "explanation": "Recall = TP / (TP + FN). Maximizing recall minimizes False Negatives, ensuring fewer patients with actual illnesses go undetected."
    },
    {
        "id": "ml_overfit_001",
        "role": "Machine Learning Engineer",
        "topic": "Overfitting & Regularization",
        "difficulty": "intermediate",
        "question": "Which regularization technique adds the sum of absolute values of weights to the loss function (L1 Penalty) and encourages sparse feature weights?",
        "options": {
            "A": "Ridge Regression",
            "B": "Lasso Regression",
            "C": "Elastic Net with l1_ratio=0",
            "D": "Early Stopping"
        },
        "correct_answer": "B",
        "explanation": "Lasso (L1 regularization) penalizes the absolute magnitude of coefficients, forcing irrelevant feature weights to become exactly zero (feature selection)."
    },
    {
        "id": "ml_cv_001",
        "role": "Machine Learning Engineer",
        "topic": "Cross-Validation",
        "difficulty": "intermediate",
        "question": "Why is Stratified K-Fold cross-validation preferred over standard K-Fold cross-validation on imbalanced classification datasets?",
        "options": {
            "A": "It trains the model faster by skipping random folds",
            "B": "It ensures each fold maintains the same percentage of samples for each class as the complete dataset",
            "C": "It removes outliers before partitioning data",
            "D": "It generates synthetic data samples for underrepresented classes"
        },
        "correct_answer": "B",
        "explanation": "Stratified K-Fold guarantees that class distribution proportions in each fold reflect the overall dataset distribution, preventing folds with zero positive instances."
    },
    {
        "id": "ml_dl_001",
        "role": "Machine Learning Engineer",
        "topic": "Deep Learning Fundamentals",
        "difficulty": "advanced",
        "question": "What is the primary cause of the 'Vanishing Gradient Problem' in deep neural networks when using the Sigmoid activation function?",
        "options": {
            "A": "The derivative of Sigmoid has a maximum value of 0.25, causing gradients to diminish exponentially through chain rule multiplication",
            "B": "Sigmoid outputs values strictly between -1 and 1",
            "C": "Sigmoid requires exponential computation that overflows GPU registers",
            "D": "The learning rate becomes too large during backpropagation"
        },
        "correct_answer": "A",
        "explanation": "Sigmoid's derivative is σ'(x) = σ(x)(1 - σ(x)), which tops out at 0.25. Multiplying numbers <= 0.25 across many layers causes gradients to decay toward zero."
    },

    # =========================================================================
    # PYTHON DEVELOPER
    # =========================================================================
    {
        "id": "py_gen_001",
        "role": "Python Developer",
        "topic": "Generators & Iterators",
        "difficulty": "beginner",
        "question": "What will be the output of the following Python code?\n\n```python\ndef count():\n    yield 1\n    yield 2\n    yield 3\n\nc = count()\nprint(next(c), next(c))\n```",
        "options": {
            "A": "1 1",
            "B": "1 2",
            "C": "[1, 2]",
            "D": "StopIteration"
        },
        "correct_answer": "B",
        "explanation": "Calling `next()` resumes generator execution from where it last yielded. The first call yields 1, and the second call yields 2."
    },
    {
        "id": "py_oop_001",
        "role": "Python Developer",
        "topic": "Data Types & Mutability",
        "difficulty": "intermediate",
        "question": "What is the output of the following Python snippet?\n\n```python\ndef append_to(element, target=[]):\n    target.append(element)\n    return target\n\nprint(append_to(1))\nprint(append_to(2))\n```",
        "options": {
            "A": "[1] then [2]",
            "B": "[1] then [1, 2]",
            "C": "[1] then [[1], 2]",
            "D": "TypeError"
        },
        "correct_answer": "B",
        "explanation": "Default argument expressions in Python are evaluated once when the function is defined, not each time it is called. The same mutable list `target` is reused across calls."
    },
    {
        "id": "py_dec_001",
        "role": "Python Developer",
        "topic": "Decorators",
        "difficulty": "advanced",
        "question": "What is the primary purpose of using `functools.wraps` inside a custom Python decorator?",
        "options": {
            "A": "To accelerate decorator execution speed using C-extensions",
            "B": "To preserve the original function's metadata such as `__name__` and `__doc__`",
            "C": "To allow the decorator to accept keyword arguments",
            "D": "To force garbage collection of decorated functions"
        },
        "correct_answer": "B",
        "explanation": "Without `functools.wraps(fn)`, the wrapped function's `__name__` becomes 'wrapper' and its docstring is overwritten, causing issues with introspection, debugging, and documentation generators."
    },

    # =========================================================================
    # FRONTEND DEVELOPER & REACT
    # =========================================================================
    {
        "id": "fe_react_001",
        "role": "Frontend Developer",
        "topic": "React Hooks",
        "difficulty": "beginner",
        "question": "In React, which hook is used to perform side effects such as data fetching, manual DOM mutations, and subscriptions?",
        "options": {
            "A": "useState",
            "B": "useContext",
            "C": "useEffect",
            "D": "useReducer"
        },
        "correct_answer": "C",
        "explanation": "`useEffect` lets you synchronize a component with external systems (network requests, subscriptions, DOM listeners) after rendering."
    },
    {
        "id": "fe_js_001",
        "role": "Frontend Developer",
        "topic": "JavaScript Event Loop",
        "difficulty": "intermediate",
        "question": "What will be printed to the browser console by this JavaScript code?\n\n```javascript\nconsole.log(1);\nsetTimeout(() => console.log(2), 0);\nPromise.resolve().then(() => console.log(3));\nconsole.log(4);\n```",
        "options": {
            "A": "1, 2, 3, 4",
            "B": "1, 4, 2, 3",
            "C": "1, 4, 3, 2",
            "D": "1, 3, 4, 2"
        },
        "correct_answer": "C",
        "explanation": "Synchronous code runs first (1, 4). Microtasks (`Promise.then`) run next before the next macrotask (3). Macrotasks (`setTimeout`) run last (2). Result: 1, 4, 3, 2."
    },
    {
        "id": "fe_css_001",
        "role": "Frontend Developer",
        "topic": "CSS Layout & Box Model",
        "difficulty": "beginner",
        "question": "When `box-sizing: border-box;` is applied to an element with width: 200px and padding: 20px, what is its final rendered outer width?",
        "options": {
            "A": "240px",
            "B": "220px",
            "C": "200px",
            "D": "180px"
        },
        "correct_answer": "C",
        "explanation": "With `border-box`, padding and borders are included within the specified width, meaning the element stays exactly 200px wide."
    },

    # =========================================================================
    # BACKEND DEVELOPER & FULL STACK
    # =========================================================================
    {
        "id": "be_rest_001",
        "role": "Backend Developer",
        "topic": "RESTful Architecture",
        "difficulty": "beginner",
        "question": "Which HTTP status code should be returned when a client attempts to access a protected resource without presenting valid authentication credentials?",
        "options": {
            "A": "400 Bad Request",
            "B": "401 Unauthorized",
            "C": "403 Forbidden",
            "D": "404 Not Found"
        },
        "correct_answer": "B",
        "explanation": "401 Unauthorized indicates that the request lacks valid authentication credentials. 403 Forbidden means the server understands identity but denies permission."
    },
    {
        "id": "be_cache_001",
        "role": "Backend Developer",
        "topic": "Caching & Redis",
        "difficulty": "intermediate",
        "question": "What is the 'Cache Stampede' (or Thundering Herd) problem in backend systems?",
        "options": {
            "A": "When Redis runs out of memory and crashes",
            "B": "When a hot cached key expires, and thousands of concurrent requests hit the database simultaneously to recompute it",
            "C": "When cache read latency exceeds network socket timeouts",
            "D": "When client cookies overwrite server sessions"
        },
        "correct_answer": "B",
        "explanation": "A Cache Stampede occurs when a popular cached entry expires, causing many concurrent requests to simultaneously miss cache and swamp the backend database."
    },
    {
        "id": "be_sec_001",
        "role": "Backend Developer",
        "topic": "Security & JWT",
        "difficulty": "advanced",
        "question": "Where should sensitive refresh tokens ideally be stored in browser-based Single Page Applications (SPAs) to mitigate XSS attacks?",
        "options": {
            "A": "localStorage",
            "B": "sessionStorage",
            "C": "In an `HttpOnly`, `Secure`, `SameSite` cookie",
            "D": "In a global JavaScript variable"
        },
        "correct_answer": "C",
        "explanation": "An `HttpOnly` cookie cannot be read by JavaScript scripts running on the page, shielding authentication credentials from malicious XSS injection payloads."
    },

    # =========================================================================
    # CLOUD & DEVOPS ENGINEER
    # =========================================================================
    {
        "id": "devops_dock_001",
        "role": "Cloud / DevOps Engineer",
        "topic": "Docker & Containers",
        "difficulty": "beginner",
        "question": "What is the primary difference between a Docker Image and a Docker Container?",
        "options": {
            "A": "Images are virtual machines while containers are microservices",
            "B": "An Image is a read-only template, whereas a Container is a runnable instance of an image with a writeable layer",
            "C": "Images run in production while containers run only locally",
            "D": "There is no difference; the terms are interchangeable"
        },
        "correct_answer": "B",
        "explanation": "A Docker Image is an immutable, read-only snapshot containing the application and dependencies. A Container is an isolated execution instance created from that image."
    },
    {
        "id": "devops_k8s_001",
        "role": "Cloud / DevOps Engineer",
        "topic": "Kubernetes",
        "difficulty": "intermediate",
        "question": "What Kubernetes resource is responsible for ensuring a specified number of identical Pod replicas are running at all times?",
        "options": {
            "A": "Ingress",
            "B": "ReplicaSet",
            "C": "ConfigMap",
            "D": "Namespace"
        },
        "correct_answer": "B",
        "explanation": "A ReplicaSet's primary duty is to maintain a stable set of replica Pods running at any given time, automatically replacing failed or terminated Pods."
    },

    # =========================================================================
    # DATA ANALYST
    # =========================================================================
    {
        "id": "da_sql_001",
        "role": "Data Analyst",
        "topic": "SQL Aggregations",
        "difficulty": "beginner",
        "question": "In SQL, which clause is used to filter the results of an aggregation (e.g. `COUNT(*) > 5`) after grouping?",
        "options": {
            "A": "WHERE",
            "B": "HAVING",
            "C": "GROUP BY",
            "D": "ORDER BY"
        },
        "correct_answer": "B",
        "explanation": "The `WHERE` clause filters individual rows before aggregation; the `HAVING` clause filters aggregated groups after `GROUP BY`."
    },
    {
        "id": "da_pandas_001",
        "role": "Data Analyst",
        "topic": "Pandas Data Cleaning",
        "difficulty": "intermediate",
        "question": "In Pandas, which method returns a DataFrame with missing values (NaN) filled with a specified value or strategy?",
        "options": {
            "A": "df.dropna()",
            "B": "df.isna()",
            "C": "df.fillna()",
            "D": "df.replace_na()"
        },
        "correct_answer": "C",
        "explanation": "`df.fillna(value)` fills missing NA/NaN values using the specified value or imputation method (like mean or median)."
    }
]


def get_available_mcq_roles() -> List[str]:
    """Return all unique job roles available in the question bank."""
    roles = []
    for q in VERIFIED_MCQ_BANK:
        r = q.get("role")
        if r and r not in roles:
            roles.append(r)
    return roles


def get_topics_for_role(role: Optional[str] = None) -> List[str]:
    """Return all unique topics for a given role (or all topics if role is None)."""
    topics = []
    role_clean = (role or "").strip().lower()
    for q in VERIFIED_MCQ_BANK:
        q_role = q.get("role", "").lower()
        if not role_clean or (role_clean in q_role or q_role in role_clean):
            t = q.get("topic")
            if t and t not in topics:
                topics.append(t)
    return topics


def get_mcq_questions(
    role: Optional[str] = None,
    topic: Optional[str] = None,
    difficulty: Optional[str] = None,
    limit: int = 10
) -> List[Dict[str, Any]]:
    """
    Filter verified MCQ questions matching role, topic, and difficulty.
    Falls back gracefully to related role or general pool if specific filters return fewer than requested.
    """
    filtered = []
    role_clean = (role or "").strip().lower()
    topic_clean = (topic or "").strip().lower()
    diff_clean = (difficulty or "").strip().lower()

    # 1. Exact matches
    for q in VERIFIED_MCQ_BANK:
        q_role = q.get("role", "").lower()
        q_topic = q.get("topic", "").lower()
        q_diff = q.get("difficulty", "").lower()

        role_match = not role_clean or (role_clean in q_role or q_role in role_clean)
        topic_match = not topic_clean or topic_clean in q_topic
        diff_match = not diff_clean or diff_clean == q_diff

        if role_match and topic_match and diff_match:
            filtered.append(q)

    # 2. Relax difficulty if we need more
    if len(filtered) < limit:
        for q in VERIFIED_MCQ_BANK:
            if q not in filtered:
                q_role = q.get("role", "").lower()
                if not role_clean or (role_clean in q_role or q_role in role_clean):
                    filtered.append(q)
            if len(filtered) >= limit:
                break

    # 3. Fallback to general pool if still fewer
    if len(filtered) < limit:
        for q in VERIFIED_MCQ_BANK:
            if q not in filtered:
                filtered.append(q)
            if len(filtered) >= limit:
                break

    return filtered[:limit]


def score_mcq_submission(
    questions: List[Dict[str, Any]],
    submitted_answers: Dict[str, str]
) -> Dict[str, Any]:
    """
    Deterministic server-side grading.
    Never relies on an LLM to judge objective MCQ correctness.
    Formula:
        correct = sum(submitted_answers.get(q.id) == q.correct_answer for q in questions)
        percentage = round((correct / total) * 100, 2)
    """
    correct_count = 0
    incorrect_count = 0
    unanswered_count = 0
    review_list = []
    topic_performance: Dict[str, Dict[str, int]] = {}
    difficulty_performance: Dict[str, Dict[str, int]] = {}

    for q in questions:
        qid = q["id"]
        submitted = submitted_answers.get(qid)
        correct_ans = q.get("correct_answer")
        topic = q.get("topic", "General")
        diff = q.get("difficulty", "intermediate")

        if topic not in topic_performance:
            topic_performance[topic] = {"total": 0, "correct": 0}
        topic_performance[topic]["total"] += 1

        if diff not in difficulty_performance:
            difficulty_performance[diff] = {"total": 0, "correct": 0}
        difficulty_performance[diff]["total"] += 1

        if submitted is None or submitted == "":
            status = "unanswered"
            is_correct = False
            unanswered_count += 1
        elif submitted == correct_ans:
            status = "correct"
            is_correct = True
            correct_count += 1
            topic_performance[topic]["correct"] += 1
            difficulty_performance[diff]["correct"] += 1
        else:
            status = "incorrect"
            is_correct = False
            incorrect_count += 1

        review_list.append({
            "id": qid,
            "question": q.get("question"),
            "options": q.get("options", {}),
            "submitted_answer": submitted,
            "correct_answer": correct_ans,
            "is_correct": is_correct,
            "status": status,
            "explanation": q.get("explanation", ""),
            "topic": topic,
            "difficulty": diff
        })

    total = len(questions)
    percentage = round((correct_count / total * 100.0), 2) if total > 0 else 0.0

    # Personalized topic recommendations
    recommendations = []
    for top, stats in topic_performance.items():
        if stats["total"] > 0:
            pct = stats["correct"] / stats["total"]
            if pct < 0.6:
                recommendations.append(f"Focus on '{top}': scored {stats['correct']}/{stats['total']} ({round(pct*100)}%). Review foundational concepts.")
            elif pct == 1.0:
                recommendations.append(f"Strong mastery in '{top}': {stats['correct']}/{stats['total']} perfect score!")

    if not recommendations:
        recommendations.append("Good consistency across tested topics. Advance to harder questions or timed exam mode.")

    return {
        "total_questions": total,
        "correct_answers": correct_count,
        "incorrect_answers": incorrect_count,
        "unanswered_questions": unanswered_count,
        "score_percentage": percentage,
        "passed": percentage >= 70.0,
        "topic_performance": topic_performance,
        "difficulty_performance": difficulty_performance,
        "recommendations": recommendations,
        "questions_review": review_list
    }
