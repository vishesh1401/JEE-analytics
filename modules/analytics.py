
def calculate_score(correct, incorrect):
    return (correct * 4) - incorrect


def calculate_accuracy(correct, incorrect):
    attempted = correct + incorrect

    if attempted == 0:
        return 0.0

    return round((correct / attempted) * 100, 2)
