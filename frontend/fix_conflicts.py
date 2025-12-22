import re
import sys

def resolve_conflicts(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    # Remove all merge conflict markers, keeping HEAD version
    # Pattern 1: Standard conflict
    pattern1 = r'<<<<<<< HEAD\r?\n(.*?)\r?\n=======\r?\n.*?\r?\n>>>>>>> [^\r\n]+\r?\n'
    resolved = re.sub(pattern1, r'\1\n', content, flags=re.DOTALL)
    
    # Pattern 2: Conflict at start of line
    pattern2 = r'^<<<<<<< HEAD.*?$'
    resolved = re.sub(pattern2, '', resolved, flags=re.MULTILINE)
    
    pattern3 = r'^=======.*?$'
    resolved = re.sub(pattern3, '', resolved, flags=re.MULTILINE)
    
    pattern4 = r'^>>>>>>> .*?$'
    resolved = re.sub(pattern4, '', resolved, flags=re.MULTILINE)
    
    with open(filepath, 'w', encoding='utf-8') as f:
        f.write(resolved)
    
    print(f"Resolved conflicts in {filepath}")

if __name__ == '__main__':
    files = [
        'src/app/smart-home/smart-home-scene.component.ts',
        'src/app/smart-home/smart-home-tour.component.ts',
        'src/app/home/home.component.ts'
    ]
    
    for file in files:
        try:
            resolve_conflicts(file)
        except Exception as e:
            print(f"Error processing {file}: {e}")
