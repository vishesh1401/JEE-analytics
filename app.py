
import streamlit as st
from modules.analytics import calculate_score, calculate_accuracy

st.set_page_config(
    page_title="JEE Analytics",
    page_icon="📊",
    layout="wide"
)

st.title("JEE Analytics")
st.caption("Learn. Analyse. Improve.")

st.header("Mock Test Analysis")

correct = st.number_input(
    "Correct answers", min_value=0, max_value=75
)

incorrect = st.number_input(
    "Incorrect answers", min_value=0, max_value=75
)

if st.button("Analyse Performance"):
    if correct + incorrect > 75:
        st.error("Total attempted questions cannot exceed 75.")
    else:
        score = calculate_score(correct, incorrect)
        accuracy = calculate_accuracy(correct, incorrect)

        col1, col2, col3 = st.columns(3)

        col1.metric("Total Score", f"{score}/300")
        col2.metric("Accuracy", f"{accuracy}%")
        col3.metric("Unattempted", 75 - correct - incorrect)
