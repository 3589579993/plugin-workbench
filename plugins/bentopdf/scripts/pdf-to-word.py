import sys

from pdf2docx import Converter


def convert(source, destination):
    converter = Converter(source)
    try:
        converter.convert(destination)
    finally:
        converter.close()


if __name__ == "__main__":
    convert(*sys.argv[1:])
