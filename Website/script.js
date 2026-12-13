
let analyzeButton = document.getElementById("analyze-btn");
let resetButton = document.getElementById("reset-btn");

let problemInput = document.getElementById("problem");
let codeInput = document.getElementById("code");

let resultArea = document.getElementById("result-area");
let resultTitle = document.getElementById("result-title");
let errorMessage = document.getElementById("error-message");
let errorExplanation = document.getElementById("error-explanation");
let errorHint = document.getElementById("error-hint");

function addIssue(issues, title, line, message, explanation, hint) {
    issues.push({
        title: title,
        line: line,
        message: message,
        explanation: explanation,
        hint: hint
    });
}

function removeCommentsAndStrings(code) {
    let result = "";
    let state = "normal";

    for (let i = 0; i < code.length; i++) {
        let current = code[i];
        let next = code[i + 1];

        if (state == "normal") {
            if (current == "/" && next == "/") {
                state = "lineComment";
                result += "  ";
                i++;
            } else if (current == "/" && next == "*") {
                state = "blockComment";
                result += "  ";
                i++;
            } else if (current == '"') {
                state = "string";
                result += " ";
            } else if (current == "'") {
                state = "character";
                result += " ";
            } else {
                result += current;
            }
        } else if (state == "lineComment") {
            if (current == "\n") {
                state = "normal";
                result += "\n";
            } else {
                result += " ";
            }
        } else if (state == "blockComment") {
            if (current == "*" && next == "/") {
                state = "normal";
                result += "  ";
                i++;
            } else {
                result += current == "\n" ? "\n" : " ";
            }
        } else if (state == "string" || state == "character") {
            if (current == "\\") {
                result += "  ";
                i++;
            } else if (
                (state == "string" && current == '"') ||
                (state == "character" && current == "'")
            ) {
                state = "normal";
                result += " ";
            } else {
                result += current == "\n" ? "\n" : " ";
            }
        }
    }

    return result;
}

function checkMain(code, issues) {
    if (!/\bmain\s*\(/.test(code)) {
        addIssue(
            issues,
            "Main function not found",
            1,
            "No main() function was found.",
            "A normal C++ program begins execution from its main() function.",
            "Check whether you have declared int main() correctly."
        );
    }
}

function checkIncludes(code, issues) {
    if (/\b(cout|cin)\b/.test(code) && !/#include\s*<iostream>/.test(code)) {
        addIssue(
            issues,
            "Missing iostream header",
            1,
            "Your code uses cin or cout but does not appear to include iostream.",
            "The iostream header provides standard input and output facilities in C++.",
            "Check the header files at the beginning of your program."
        );
    }

    if (
        /\b(cout|cin)\b/.test(code) &&
        !/\busing\s+namespace\s+std\s*;/.test(code) &&
        !/\bstd\s*::\s*(cout|cin)\b/.test(code)
    ) {
        addIssue(
            issues,
            "Possible namespace issue",
            1,
            "You are using cin or cout without an apparent std namespace reference.",
            "cin and cout belong to the standard namespace in C++.",
            "Consider using std::cout and std::cin, or declaring using namespace std."
        );
    }
}

function checkBrackets(code, issues) {
    let stack = [];
    let pairs = {
        "}": "{",
        ")": "(",
        "]": "["
    };

    for (let i = 0; i < code.length; i++) {
        let current = code[i];
        let line = code.substring(0, i).split("\n").length;

        if (current == "{" || current == "(" || current == "[") {
            stack.push({
                symbol: current,
                line: line
            });
        } else if (current == "}" || current == ")" || current == "]") {
            if (stack.length == 0 || stack[stack.length - 1].symbol != pairs[current]) {
                addIssue(
                    issues,
                    "Unmatched closing bracket",
                    line,
                    "Unexpected closing bracket " + current + " on line " + line + ".",
                    "Every closing bracket must match the correct opening bracket.",
                    "Check the opening bracket that belongs to this closing bracket."
                );
            } else {
                stack.pop();
            }
        }
    }

    for (let i = 0; i < stack.length; i++) {
        addIssue(
            issues,
            "Unclosed bracket",
            stack[i].line,
            "Opening bracket " + stack[i].symbol + " on line " + stack[i].line + " has no matching closing bracket.",
            "C++ uses brackets to define blocks, function parameters, and array positions.",
            "Find the matching closing bracket for this opening bracket."
        );
    }
}

function checkSemicolons(code, issues) {
    let lines = code.split("\n");

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        if (line == "") {
            continue;
        }

        if (
            /^(#|else\b|if\s*\(|for\s*\(|while\s*\(|switch\s*\(|case\b|default\s*:|do\b|try\b|catch\s*\(|class\b|struct\b|enum\b|namespace\b|using\s+namespace\b)/.test(line)
        ) {
            continue;
        }

        if (
            /^[{}]/.test(line) ||
            /[{}]\s*$/.test(line)
        ) {
            continue;
        }

        if (/^(int|void|double|float|char|bool|string|long|short)\s+\w+\s*\([^;]*\)\s*(const\s*)?$/.test(line)) {
            continue;
        }

        let possibleStatement =
            /^(cout|cin)\b/.test(line) ||
            /^return\b/.test(line) ||
            /^(int|double|float|char|bool|string|long|short|auto)\s+\w+/.test(line) ||
            /^[a-zA-Z_]\w*\s*(\+\+|--|[+\-*/%]?=)/.test(line);

        if (
            possibleStatement &&
            !/[;{}:]$/.test(line) &&
            !/,$/.test(line) &&
            !/<<$/.test(line) &&
            !/>>$/.test(line)
        ) {
            addIssue(
                issues,
                "Possible missing semicolon",
                i + 1,
                "A statement on line " + (i + 1) + " may be missing a semicolon.",
                "Most C++ statements must end with a semicolon.",
                "Check the end of line " + (i + 1) + "."
            );
        }
    }
}

function checkStreams(code, issues) {
    let lines = code.split("\n");

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        if (/^cout\b/.test(line) && !/<<|;/.test(line)) {
            addIssue(
                issues,
                "Possible cout operator issue",
                i + 1,
                "The cout statement does not appear to contain an insertion operator.",
                "cout normally uses << to send data to the output stream.",
                "Check whether you have used << correctly."
            );
        }

        if (/^cin\b/.test(line) && !/>>|;/.test(line)) {
            addIssue(
                issues,
                "Possible cin operator issue",
                i + 1,
                "The cin statement does not appear to contain an extraction operator.",
                "cin normally uses >> to receive input.",
                "Check whether you have used >> correctly."
            );
        }
    }
}

function checkUndeclaredVariables(code, issues) {
    let lines = code.split("\n");
    let declared = new Set();

    let declarationPattern = /\b(?:int|double|float|char|bool|string|long|short|auto)\s+([A-Za-z_]\w*)/g;

    let lineNumber = 1;

    while (lineNumber <= lines.length) {
        let line = lines[lineNumber - 1];
        let match;

        while ((match = declarationPattern.exec(line)) !== null) {
            declared.add(match[1]);
        }

        declarationPattern.lastIndex = 0;
        lineNumber++;
    }

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        let inputPattern = /\bcin\s*>>\s*([A-Za-z_]\w*)/g;
        let assignmentPattern = /(?:^|[;{}]\s*)([A-Za-z_]\w*)\s*(?:\+\+|--|[+\-*/%]?=)/g;

        let match;

        while ((match = inputPattern.exec(line)) !== null) {
            let variable = match[1];

            if (!declared.has(variable)) {
                addIssue(
                    issues,
                    "Possible undeclared variable",
                    i + 1,
                    "The variable '" + variable + "' is used with cin but no declaration was found.",
                    "A variable must normally be declared with a data type before it is used.",
                    "Check whether you declared '" + variable + "' before taking its input."
                );

                declared.add(variable);
            }
        }

        while ((match = assignmentPattern.exec(line)) !== null) {
            let variable = match[1];

            if (
                !declared.has(variable) &&
                !["if", "while", "for", "return", "cout", "cin"].includes(variable)
            ) {
                addIssue(
                    issues,
                    "Possible undeclared variable",
                    i + 1,
                    "The variable '" + variable + "' is assigned a value but no declaration was found.",
                    "C++ variables need a data type declaration before they can be used.",
                    "Check whether '" + variable + "' has been declared earlier."
                );

                declared.add(variable);
            }
        }
    }
}

function checkDataTypes(code, issues) {
    let lines = code.split("\n");

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        if (/^(int|long|short)\s+\w+\s*=\s*["']/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect data type",
                i + 1,
                "Text appears to be assigned to an integer variable.",
                "Integer variables store whole numbers, not text strings.",
                "Check whether this variable should use string or another suitable data type."
            );
        }

        if (/^(float|double)\s+\w+\s*=\s*["']/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect data type",
                i + 1,
                "Text appears to be assigned to a decimal number variable.",
                "Float and double variables store numeric values.",
                "Check whether the assigned value matches the declared data type."
            );
        }

        if (/^bool\s+\w+\s*=\s*["']/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect data type",
                i + 1,
                "Text appears to be assigned to a boolean variable.",
                "A boolean variable normally stores true or false.",
                "Check whether you intended to use a bool or string variable."
            );
        }

        if (/^char\s+\w+\s*=\s*["'][^"']{2,}["']/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect character value",
                i + 1,
                "A char variable appears to contain more than one character.",
                "A char normally stores one character, while a string stores multiple characters.",
                "Check whether you should use string instead of char."
            );
        }
    }
}

function checkOperators(code, issues) {
    let lines = code.split("\n");

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i];

        if (/\b(if|while)\s*\([^)]*(?<![=!<>])=(?!=)[^)]*\)/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect comparison operator",
                i + 1,
                "A single assignment operator appears inside a condition.",
                "The = operator assigns a value, while == compares two values.",
                "Check whether you intended to use == instead of =."
            );
        }

        if (/\b(if|while)\s*\([^)]*&[^&][^)]*\)/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect logical operator",
                i + 1,
                "A single & appears inside a condition.",
                "The logical AND operator is &&. A single & has a different meaning in C++.",
                "Check whether you intended to use &&."
            );
        }

        if (/\b(if|while)\s*\([^)]*\|[^|][^)]*\)/.test(line)) {
            addIssue(
                issues,
                "Possible incorrect logical operator",
                i + 1,
                "A single | appears inside a condition.",
                "The logical OR operator is ||. A single | has a different meaning in C++.",
                "Check whether you intended to use ||."
            );
        }
    }
}

function checkInfiniteLoops(code, issues) {
    let lines = code.split("\n");

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();

        if (/^while\s*\(\s*(true|1)\s*\)/.test(line)) {
            addIssue(
                issues,
                "Potential infinite loop",
                i + 1,
                "This while loop has a condition that is always true.",
                "A loop continues running while its condition remains true. This loop may never stop unless it exits internally.",
                "Check whether you need a changing condition or a break statement."
            );
        }

        if (/^for\s*\(\s*;\s*;\s*\)/.test(line)) {
            addIssue(
                issues,
                "Potential infinite loop",
                i + 1,
                "This for loop has no condition to make it stop.",
                "A for loop without a stopping condition continues indefinitely unless it exits internally.",
                "Check whether you need a stopping condition or a break statement."
            );
        }
    }
}

function analyzeCode() {
    let problem = problemInput.value.trim();
    let code = codeInput.value;

    resultArea.style.display = "block";

    if (problem == "" || code.trim() == "") {
        resultTitle.textContent = "Incomplete Submission";
        errorMessage.textContent = "Please enter both the problem statement and your C++ code.";
        errorExplanation.textContent = "Both fields are necessary for this analysis.";
        errorHint.textContent = "Fill in the missing field and submit again.";
        return;
    }

    let issues = [];
    let cleanCode = removeCommentsAndStrings(code);

    checkMain(cleanCode, issues);
    checkIncludes(cleanCode, issues);
    checkBrackets(cleanCode, issues);
    checkSemicolons(cleanCode, issues);
    checkStreams(cleanCode, issues);
    checkUndeclaredVariables(cleanCode, issues);
    checkDataTypes(code, issues);
    checkOperators(cleanCode, issues);
    checkInfiniteLoops(cleanCode, issues);

    if (issues.length > 0) {
        resultTitle.textContent = issues.length + " Possible Issue(s) Found";

        let messages = "";
        let explanations = "";
        let hints = "";

        for (let i = 0; i < issues.length; i++) {
            messages += (i + 1) + ". " + issues[i].title + "\n";
            messages += "Line: " + issues[i].line + "\n";
            messages += issues[i].message + "\n\n";

            explanations += (i + 1) + ". " + issues[i].explanation + "\n\n";
            hints += (i + 1) + ". " + issues[i].hint + "\n\n";
        }

        errorMessage.textContent = messages;
        errorExplanation.textContent = explanations;
        errorHint.textContent = hints;
    } else {
        resultTitle.textContent = "No Common Issues Found";
        errorMessage.textContent = "Our current checks did not detect any of the issues we look for.";
        errorExplanation.textContent = "This does not guarantee that your C++ program is correct. Some errors require a real compiler to identify.";
        errorHint.textContent = "Compile your program and test it with different inputs.";
    }
}

analyzeButton.onclick = analyzeCode;

resetButton.onclick = function() {
    problemInput.value = "";
    codeInput.value = "";
    resultArea.style.display = "none";
};
