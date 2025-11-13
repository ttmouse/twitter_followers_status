#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
学问清澈 - 知识卡片生成器
基于苹果设计风格的学术知识可视化
"""

from PIL import Image, ImageDraw, ImageFont
import math

class KnowledgeCardGenerator:
    def __init__(self, width=1920, height=1080):
        """初始化生成器"""
        self.width = width
        self.height = height
        self.background_color = (255, 255, 255)  # 纯白背景
        self.text_color = (30, 30, 30)  # 深炭灰文字
        self.accent_color = (240, 240, 240)  # 淡灰强调色

    def create_card(self):
        """创建知识卡片"""
        # 创建画布
        image = Image.new('RGB', (self.width, self.height), self.background_color)
        draw = ImageDraw.Draw(image)

        # 加载苹方字体
        title_font = None
        subtitle_font = None
        body_font = None
        source_font = None

        try:
            # macOS系统字体路径
            font_path = "/System/Library/Fonts/PingFang.ttc"
            title_font = ImageFont.truetype(font_path, 84)  # 主标题
            subtitle_font = ImageFont.truetype(font_path, 48)  # 副标题
            body_font = ImageFont.truetype(font_path, 60)  # 正文
            source_font = ImageFont.truetype(font_path, 36)  # 来源
        except Exception as e:
            print(f"警告: 无法加载苹方字体 ({e}),使用备用字体")
            try:
                # 尝试其他可能的路径
                alt_font_path = "/System/Library/Fonts/Supplemental/PingFang.ttc"
                title_font = ImageFont.truetype(alt_font_path, 84)
                subtitle_font = ImageFont.truetype(alt_font_path, 48)
                body_font = ImageFont.truetype(alt_font_path, 60)
                source_font = ImageFont.truetype(alt_font_path, 36)
            except:
                # 使用基本字体
                title_font = ImageFont.load_default()
                subtitle_font = ImageFont.load_default()
                body_font = ImageFont.load_default()
                source_font = ImageFont.load_default()

        # 主题文本
        title = "大学之道"
        subtitle = "在明明德 在亲民 在止于至善"
        source = "——《大学》"

        # 计算文本尺寸
        title_bbox = draw.textbbox((0, 0), title, font=title_font)
        title_width = title_bbox[2] - title_bbox[0]
        title_height = title_bbox[3] - title_bbox[1]

        subtitle_bbox = draw.textbbox((0, 0), subtitle, font=subtitle_font)
        subtitle_width = subtitle_bbox[2] - subtitle_bbox[0]
        subtitle_height = subtitle_bbox[3] - subtitle_bbox[1]

        # 计算布局
        total_height = title_height + subtitle_height + 120  # 包含间距
        start_y = (self.height - total_height) // 2

        # 绘制主标题
        title_x = (self.width - title_width) // 2
        title_y = start_y

        # 添加微妙的阴影效果
        shadow_offset = 2
        draw.text(
            (title_x + shadow_offset, title_y + shadow_offset),
            title,
            font=title_font,
            fill=(200, 200, 200)  # 淡灰色阴影
        )

        # 绘制主标题
        draw.text(
            (title_x, title_y),
            title,
            font=title_font,
            fill=self.text_color
        )

        # 绘制副标题
        subtitle_x = (self.width - subtitle_width) // 2
        subtitle_y = title_y + title_height + 60

        draw.text(
            (subtitle_x, subtitle_y),
            subtitle,
            font=subtitle_font,
            fill=self.text_color
        )

        # 确保source_font已定义
        if source_font is None:
            source_font = ImageFont.load_default()
        source_bbox = draw.textbbox((0, 0), source, font=source_font)
        source_width = source_bbox[2] - source_bbox[0]
        source_x = (self.width - source_width) // 2
        source_y = subtitle_y + subtitle_height + 80

        draw.text(
            (source_x, source_y),
            source,
            font=source_font,
            fill=(120, 120, 120)  # 中等灰色
        )

        # 添加装饰性元素 - 极简线条
        line_color = (220, 220, 220)
        line_y = title_y - 40
        line_length = 120
        line_x1 = (self.width - line_length) // 2
        line_x2 = line_x1 + line_length

        draw.line(
            [(line_x1, line_y), (line_x2, line_y)],
            fill=line_color,
            width=1
        )

        # 底部装饰线
        bottom_line_y = source_y + 60
        draw.line(
            [(line_x1, bottom_line_y), (line_x2, bottom_line_y)],
            fill=line_color,
            width=1
        )

        # 添加微妙的渐变效果 (通过叠加半透明矩形实现)
        gradient = Image.new('RGBA', (self.width, self.height), (0, 0, 0, 0))
        gradient_draw = ImageDraw.Draw(gradient)

        # 顶部淡灰渐变
        for i in range(100):
            alpha = int(5 * (1 - i / 100))  # 非常微妙的渐变
            gradient_draw.rectangle(
                [0, i, self.width, i + 1],
                fill=(240, 240, 240, alpha)
            )

        # 底部淡灰渐变
        for i in range(100):
            alpha = int(5 * (1 - i / 100))
            gradient_draw.rectangle(
                [0, self.height - i - 1, self.width, self.height - i],
                fill=(240, 240, 240, alpha)
            )

        # 合并渐变
        image = Image.alpha_composite(image.convert('RGBA'), gradient).convert('RGB')

        return image

    def save_card(self, filename="knowledge_card.png"):
        """保存知识卡片"""
        card = self.create_card()
        card.save(filename, quality=95, dpi=(300, 300))
        print(f"知识卡片已保存: {filename}")
        print(f"尺寸: {self.width}x{self.height} 像素 (16:9)")
        print(f"格式: PNG, 300 DPI, 高质量")
        return filename

# 主程序
if __name__ == "__main__":
    print("=" * 60)
    print("学问清澈 - 知识卡片生成器")
    print("=" * 60)
    print("主题: 大学之道 在明明德 在亲民 在止于至善")
    print("设计风格: 苹果设计哲学")
    print("字体: 苹方 (PingFang SC)")
    print("=" * 60)

    generator = KnowledgeCardGenerator()
    output_file = generator.save_card("大学之道_知识卡片.png")

    print("\n生成完成!")
    print(f"文件: {output_file}")
    print("适合: 全屏展示、演示文稿、知识分享")
